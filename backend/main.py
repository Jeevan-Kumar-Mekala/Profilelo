import hmac
import os
import re
import shutil
from datetime import datetime
from bson import ObjectId
from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from database import (
    profile_collection,
    projects_collection,
    certificates_collection,
    messages_collection,
)
from models import (
    ContactMessage,
    ProfileUpdate,
    EducationItem,
    SkillCreate,
    SkillUpdate,
    SkillDelete,
    SkillLinkSet,
    ProjectCreate,
    CertificateCreate,
)

app = FastAPI(title="Dynamic MongoDB Portfolio API")

raw_origins = os.getenv(
    "CORS_ORIGINS",
    "http://localhost:3000,http://127.0.0.1:3000",
)
allowed_origins = [o.strip() for o in raw_origins.split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

ADMIN_TOKEN = os.getenv("ADMIN_TOKEN", "")


def require_admin(x_admin_token: str = Header(default="")):
    if not ADMIN_TOKEN:
        if os.getenv("ENV", "").lower() == "production":
            raise HTTPException(
                status_code=503,
                detail="Admin authentication is not configured for production.",
            )
        return
    if not x_admin_token or not hmac.compare_digest(x_admin_token, ADMIN_TOKEN):
        raise HTTPException(status_code=401, detail="Invalid or missing admin token.")


UPLOAD_DIR = "uploads"
for sub in ["avatar", "resume", "projects", "certificates"]:
    os.makedirs(os.path.join(UPLOAD_DIR, sub), exist_ok=True)

app.mount("/uploads", StaticFiles(directory=UPLOAD_DIR), name="uploads")


def serialize_doc(doc):
    if not doc:
        return None
    doc["_id"] = str(doc["_id"])
    return doc


def parse_object_id(doc_id: str) -> ObjectId:
    if not ObjectId.is_valid(doc_id):
        raise HTTPException(status_code=400, detail="Invalid ID format")
    return ObjectId(doc_id)


def make_slug(text: str) -> str:
    base = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-") or "item"
    suffix = datetime.utcnow().strftime("%Y%m%d%H%M%S%f")
    return f"{base}-{suffix}"


def get_or_create_profile_doc():
    profile = profile_collection.find_one()
    if not profile:
        blank = {
            "full_name": "",
            "headline": "",
            "bio": "",
            "location": "",
            "email": "",
            "github": "",
            "linkedin": "",
            "avatar_url": "",
            "resume_url": "",
            "education": [],
            "skills": {},
            "skill_links": {},
        }
        res = profile_collection.insert_one(blank)
        profile = profile_collection.find_one({"_id": res.inserted_id})
    return profile


# --- Public Read & Contact Endpoints ---

@app.get("/api/profile")
def get_profile():
    profile = get_or_create_profile_doc()
    return serialize_doc(profile)


@app.get("/api/projects")
def get_projects():
    return [serialize_doc(p) for p in projects_collection.find()]


@app.get("/api/certificates")
def get_certificates():
    return [serialize_doc(c) for c in certificates_collection.find()]


@app.post("/api/contact", status_code=201)
def submit_contact(payload: ContactMessage):
    entry = payload.model_dump()
    entry["created_at"] = datetime.utcnow()
    result = messages_collection.insert_one(entry)
    return {
        "status": "success",
        "message": "Your message has been stored.",
        "id": str(result.inserted_id),
    }


# --- Protected Profile & Education Endpoints ---

@app.put("/api/profile", dependencies=[Depends(require_admin)])
def update_profile(payload: ProfileUpdate):
    profile = get_or_create_profile_doc()
    profile_collection.update_one(
        {"_id": profile["_id"]},
        {"$set": payload.model_dump()},
    )
    updated = profile_collection.find_one({"_id": profile["_id"]})
    return serialize_doc(updated)


@app.post("/api/education", status_code=201, dependencies=[Depends(require_admin)])
def add_education(payload: EducationItem):
    profile = get_or_create_profile_doc()
    edu_list = profile.get("education", [])
    edu_list.append(payload.model_dump())
    profile_collection.update_one({"_id": profile["_id"]}, {"$set": {"education": edu_list}})
    return serialize_doc(profile_collection.find_one({"_id": profile["_id"]}))


@app.put("/api/education/{index}", dependencies=[Depends(require_admin)])
def update_education(index: int, payload: EducationItem):
    profile = get_or_create_profile_doc()
    edu_list = profile.get("education", [])
    if index < 0 or index >= len(edu_list):
        raise HTTPException(status_code=404, detail="Education entry not found.")

    edu_list[index] = payload.model_dump()
    profile_collection.update_one({"_id": profile["_id"]}, {"$set": {"education": edu_list}})
    return serialize_doc(profile_collection.find_one({"_id": profile["_id"]}))


@app.delete("/api/education/{index}", dependencies=[Depends(require_admin)])
def delete_education(index: int):
    profile = get_or_create_profile_doc()
    edu_list = profile.get("education", [])
    if index < 0 or index >= len(edu_list):
        raise HTTPException(status_code=404, detail="Education entry not found.")

    edu_list.pop(index)
    profile_collection.update_one({"_id": profile["_id"]}, {"$set": {"education": edu_list}})
    return serialize_doc(profile_collection.find_one({"_id": profile["_id"]}))


# --- Protected Skills & Custom Skill URL Endpoints ---

@app.post("/api/skills", status_code=201, dependencies=[Depends(require_admin)])
def add_skill(payload: SkillCreate):
    profile = get_or_create_profile_doc()
    category = payload.category.strip()
    skill = payload.skill.strip()

    skills_dict = profile.get("skills", {})
    existing_list = skills_dict.get(category, [])

    if skill not in existing_list:
        existing_list.append(skill)
        skills_dict[category] = existing_list
        profile_collection.update_one(
            {"_id": profile["_id"]},
            {"$set": {"skills": skills_dict}},
        )

    return {"status": "success", "skills": skills_dict}


@app.put("/api/skills", dependencies=[Depends(require_admin)])
def edit_skill(payload: SkillUpdate):
    profile = get_or_create_profile_doc()
    skills_dict = profile.get("skills", {})
    cat_list = skills_dict.get(payload.category, [])
    if payload.old_skill not in cat_list:
        raise HTTPException(status_code=404, detail="Skill not found.")

    new_val = payload.new_skill.strip()
    if not new_val:
        raise HTTPException(status_code=400, detail="New skill cannot be empty.")

    skills_dict[payload.category] = [
        new_val if item == payload.old_skill else item for item in cat_list
    ]

    skill_links = profile.get("skill_links", {})
    if payload.old_skill in skill_links and new_val != payload.old_skill:
        skill_links[new_val] = skill_links.pop(payload.old_skill)

    profile_collection.update_one(
        {"_id": profile["_id"]},
        {"$set": {"skills": skills_dict, "skill_links": skill_links}},
    )
    return {"status": "success", "skills": skills_dict, "skill_links": skill_links}


@app.delete("/api/skills", dependencies=[Depends(require_admin)])
def remove_skill(payload: SkillDelete):
    profile = get_or_create_profile_doc()
    skills_dict = profile.get("skills", {})
    cat_list = skills_dict.get(payload.category, [])
    if payload.skill not in cat_list:
        raise HTTPException(status_code=404, detail="Skill not found.")

    updated_list = [item for item in cat_list if item != payload.skill]
    if updated_list:
        skills_dict[payload.category] = updated_list
    else:
        skills_dict.pop(payload.category, None)

    skill_links = profile.get("skill_links", {})
    skill_links.pop(payload.skill, None)

    profile_collection.update_one(
        {"_id": profile["_id"]},
        {"$set": {"skills": skills_dict, "skill_links": skill_links}},
    )
    return {"status": "success", "skills": skills_dict, "skill_links": skill_links}


@app.post("/api/skill-links", dependencies=[Depends(require_admin)])
def set_skill_link(payload: SkillLinkSet):
    profile = get_or_create_profile_doc()
    skill_key = payload.skill.strip()
    url_val = payload.url.strip()

    if not skill_key:
        raise HTTPException(status_code=400, detail="Skill name is required.")

    skill_links = profile.get("skill_links", {})
    if url_val:
        skill_links[skill_key] = url_val
    else:
        skill_links.pop(skill_key, None)

    profile_collection.update_one({"_id": profile["_id"]}, {"$set": {"skill_links": skill_links}})
    return {"status": "success", "skill_links": skill_links}


# --- Protected Projects Endpoints ---

@app.post("/api/projects", status_code=201, dependencies=[Depends(require_admin)])
def add_project(payload: ProjectCreate):
    doc = payload.model_dump()
    doc["slug"] = make_slug(payload.title)
    doc["screenshot_url"] = ""
    result = projects_collection.insert_one(doc)
    doc["_id"] = str(result.inserted_id)
    return doc


@app.put("/api/projects/{project_id}", dependencies=[Depends(require_admin)])
def update_project(project_id: str, payload: ProjectCreate):
    oid = parse_object_id(project_id)
    existing = projects_collection.find_one({"_id": oid})
    if not existing:
        raise HTTPException(status_code=404, detail="Project not found")

    projects_collection.update_one({"_id": oid}, {"$set": payload.model_dump()})
    updated = projects_collection.find_one({"_id": oid})
    return serialize_doc(updated)


@app.delete("/api/projects/{project_id}", dependencies=[Depends(require_admin)])
def delete_project(project_id: str):
    oid = parse_object_id(project_id)
    res = projects_collection.delete_one({"_id": oid})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Project not found")
    return {"status": "deleted", "id": project_id}


# --- Protected Certificates Endpoints ---

@app.post("/api/certificates", status_code=201, dependencies=[Depends(require_admin)])
def add_certificate(payload: CertificateCreate):
    doc = payload.model_dump()
    doc["slug"] = make_slug(payload.name)
    doc["document_url"] = ""
    result = certificates_collection.insert_one(doc)
    doc["_id"] = str(result.inserted_id)
    return doc


@app.put("/api/certificates/{cert_id}", dependencies=[Depends(require_admin)])
def update_certificate(cert_id: str, payload: CertificateCreate):
    oid = parse_object_id(cert_id)
    existing = certificates_collection.find_one({"_id": oid})
    if not existing:
        raise HTTPException(status_code=404, detail="Certificate not found")

    certificates_collection.update_one({"_id": oid}, {"$set": payload.model_dump()})
    updated = certificates_collection.find_one({"_id": oid})
    return serialize_doc(updated)


@app.delete("/api/certificates/{cert_id}", dependencies=[Depends(require_admin)])
def delete_certificate(cert_id: str):
    oid = parse_object_id(cert_id)
    res = certificates_collection.delete_one({"_id": oid})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Certificate not found")
    return {"status": "deleted", "id": cert_id}


# --- Protected Visual Assets Upload Endpoints ---

def save_uploaded_file(file: UploadFile, subfolder: str, fixed_stem: str = None) -> str:
    _, ext = os.path.splitext(file.filename or "")
    ext = ext.lower() if ext else ""

    if fixed_stem:
        folder_path = os.path.join(UPLOAD_DIR, subfolder)
        for existing in os.listdir(folder_path):
            existing_stem, _ = os.path.splitext(existing)
            if existing_stem == fixed_stem:
                try:
                    os.remove(os.path.join(folder_path, existing))
                except OSError:
                    pass
        safe_name = f"{fixed_stem}{ext}"
    else:
        timestamp = datetime.utcnow().strftime("%Y%m%d%H%M%S%f")
        clean_name = (file.filename or "file").replace(" ", "_")
        safe_name = f"{timestamp}_{clean_name}"

    file_path = os.path.join(UPLOAD_DIR, subfolder, safe_name)
    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
    return f"/uploads/{subfolder}/{safe_name}"


@app.post("/api/upload/profile-asset", dependencies=[Depends(require_admin)])
async def upload_profile_asset(
    asset_type: str = Form(...),
    file: UploadFile = File(...),
):
    if asset_type not in ["avatar", "resume"]:
        raise HTTPException(status_code=400, detail="asset_type must be 'avatar' or 'resume'")

    profile = get_or_create_profile_doc()
    file_url = save_uploaded_file(file, asset_type, fixed_stem=asset_type)
    field_name = "avatar_url" if asset_type == "avatar" else "resume_url"

    profile_collection.update_one({"_id": profile["_id"]}, {"$set": {field_name: file_url}})
    return {"status": "uploaded", "field": field_name, "url": file_url}


@app.post("/api/upload/project-screenshot", dependencies=[Depends(require_admin)])
async def upload_project_screenshot(
    slug: str = Form(...),
    file: UploadFile = File(...),
):
    project = projects_collection.find_one({"slug": slug})
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    file_url = save_uploaded_file(file, "projects")
    projects_collection.update_one({"slug": slug}, {"$set": {"screenshot_url": file_url}})
    return {"status": "uploaded", "slug": slug, "url": file_url}


@app.post("/api/upload/certificate-file", dependencies=[Depends(require_admin)])
async def upload_certificate_file(
    slug: str = Form(...),
    file: UploadFile = File(...),
):
    cert = certificates_collection.find_one({"slug": slug})
    if not cert:
        raise HTTPException(status_code=404, detail="Certificate not found")

    file_url = save_uploaded_file(file, "certificates")
    certificates_collection.update_one({"slug": slug}, {"$set": {"document_url": file_url}})
    return {"status": "uploaded", "slug": slug, "url": file_url}