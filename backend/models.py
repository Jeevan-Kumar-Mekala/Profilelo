from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, EmailStr, Field


class ContactMessage(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    email: EmailStr
    message: str = Field(..., min_length=1, max_length=3000)
    created_at: datetime = Field(default_factory=datetime.utcnow)


class ProfileUpdate(BaseModel):
    full_name: str = Field(default="", max_length=120)
    headline: str = Field(default="", max_length=180)
    bio: str = Field(default="", max_length=1500)
    location: str = Field(default="", max_length=150)
    email: str = Field(default="", max_length=150)
    github: str = Field(default="", max_length=300)
    linkedin: str = Field(default="", max_length=300)


class EducationItem(BaseModel):
    degree: str = Field(..., min_length=1, max_length=180)
    institution: str = Field(..., min_length=1, max_length=200)
    period: str = Field(..., min_length=1, max_length=120)


class SkillCreate(BaseModel):
    category: str = Field(..., min_length=1, max_length=100)
    skill: str = Field(..., min_length=1, max_length=100)


class SkillUpdate(BaseModel):
    category: str = Field(..., min_length=1, max_length=100)
    old_skill: str = Field(..., min_length=1, max_length=100)
    new_skill: str = Field(..., min_length=1, max_length=100)


class SkillDelete(BaseModel):
    category: str = Field(..., min_length=1, max_length=100)
    skill: str = Field(..., min_length=1, max_length=100)


class SkillLinkSet(BaseModel):
    skill: str = Field(..., min_length=1, max_length=120)
    url: str = Field(default="", max_length=500)


class ProjectCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=180)
    category: str = Field(..., min_length=1, max_length=100)
    summary: str = Field(..., min_length=1, max_length=800)
    highlights: List[str] = Field(default_factory=list)
    tech_tags: List[str] = Field(default_factory=list)
    github_url: Optional[str] = ""
    demo_url: Optional[str] = ""


class CertificateCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=180)
    issuer: str = Field(..., min_length=1, max_length=180)
    issue_date: str = Field(..., min_length=1, max_length=100)
    credential_url: Optional[str] = ""