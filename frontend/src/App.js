import React, { useCallback, useEffect, useState } from "react";
import "./App.css";

const API = process.env.REACT_APP_API_URL || "http://localhost:8000";
const TOKEN_STORAGE_KEY = "portfolio_admin_token";

function getSkillTargetUrl(skill, customSkillLinks = {}) {
  const exactCustom = customSkillLinks[skill];
  if (exactCustom) return exactCustom;

  const trimmed = skill.trim();
  const matchedKey = Object.keys(customSkillLinks).find(
    (k) => k.trim().toLowerCase() === trimmed.toLowerCase()
  );
  if (matchedKey && customSkillLinks[matchedKey]) {
    return customSkillLinks[matchedKey];
  }

  const cleaned = trimmed.toLowerCase().split("(")[0].trim();
  return `https://www.geeksforgeeks.org/?s=${encodeURIComponent(cleaned || trimmed)}`;
}

export default function App() {
  const [profile, setProfile] = useState(null);
  const [projects, setProjects] = useState([]);
  const [certificates, setCertificates] = useState([]);
  const [filter, setFilter] = useState("All");
  const [social, setSocial] = useState(null);
  const [copied, setCopied] = useState(false);
  const [assetVersion, setAssetVersion] = useState(Date.now());

  // Admin Write-Protection Token
  const [adminToken, setAdminToken] = useState(
    () => sessionStorage.getItem(TOKEN_STORAGE_KEY) || ""
  );
  const [authError, setAuthError] = useState("");

  const [openPanel, setOpenPanel] = useState(null); // "profile" | "skill" | "editSkill" | "project" | "cert" | null
  const [statusNote, setStatusNote] = useState("");

  // Profile & Education State
  const [profileForm, setProfileForm] = useState({
    full_name: "",
    headline: "",
    bio: "",
    location: "",
    email: "",
    github: "",
    linkedin: "",
  });
  const [eduForm, setEduForm] = useState({ degree: "", institution: "", period: "" });
  const [editingEduIndex, setEditingEduIndex] = useState(null);

  // Skill Add, Edit & Custom URL State
  const [skillForm, setSkillForm] = useState({
    category: "",
    customCategory: "",
    skill: "",
    customUrl: "",
  });
  const [editingSkill, setEditingSkill] = useState({
    category: "",
    oldSkill: "",
    newSkill: "",
    customUrl: "",
  });

  // Project Add & Edit State
  const [projectForm, setProjectForm] = useState({
    title: "",
    category: "",
    summary: "",
    highlights: "",
    tech_tags: "",
    github_url: "",
    demo_url: "",
  });
  const [editingProjectId, setEditingProjectId] = useState(null);

  // Certificate Add & Edit State
  const [certForm, setCertForm] = useState({
    name: "",
    issuer: "",
    issue_date: "",
    credential_url: "",
  });
  const [editingCertId, setEditingCertId] = useState(null);

  // Contact State
  const [contact, setContact] = useState({ name: "", email: "", message: "" });
  const [contactNote, setContactNote] = useState("");

  const updateAdminToken = (val) => {
    setAdminToken(val);
    setAuthError("");
    if (val) {
      sessionStorage.setItem(TOKEN_STORAGE_KEY, val);
    } else {
      sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  };

  const authHeaders = useCallback(
    (extra = {}) => {
      const headers = { ...extra };
      if (adminToken.trim()) {
        headers["X-Admin-Token"] = adminToken.trim();
      }
      return headers;
    },
    [adminToken]
  );

  const handleMutationResponse = async (res) => {
    if (res.status === 401 || res.status === 503) {
      const errData = await res.json().catch(() => ({}));
      setAuthError(
        errData.detail || "Admin token required or invalid. Enter X-Admin-Token in Profile Info."
      );
      return false;
    }
    setAuthError("");
    return res.ok;
  };

  const loadAll = useCallback(async () => {
    const [pRes, prRes, cRes] = await Promise.all([
      fetch(`${API}/api/profile`),
      fetch(`${API}/api/projects`),
      fetch(`${API}/api/certificates`),
    ]);
    if (pRes.ok) {
      const p = await pRes.json();
      setProfile(p);
      setProfileForm({
        full_name: p.full_name || "",
        headline: p.headline || "",
        bio: p.bio || "",
        location: p.location || "",
        email: p.email || "",
        github: p.github || "",
        linkedin: p.linkedin || "",
      });
      const keys = Object.keys(p.skills || {});
      setSkillForm((s) => ({
        ...s,
        category: keys.length ? keys[0] : "__new__",
      }));
      if (keys.length) {
        const firstCat = keys[0];
        const firstSkill = (p.skills[firstCat] || [])[0] || "";
        setEditingSkill({
          category: firstCat,
          oldSkill: firstSkill,
          newSkill: firstSkill,
          customUrl: (p.skill_links && p.skill_links[firstSkill]) || "",
        });
      } else {
        setEditingSkill({ category: "", oldSkill: "", newSkill: "", customUrl: "" });
      }
    }
    if (prRes.ok) setProjects(await prRes.json());
    if (cRes.ok) setCertificates(await cRes.json());
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  if (!profile) {
    return (
      <div className="wrap" style={{ padding: "3rem" }}>
        <p>Connecting to database backend at {API}...</p>
      </div>
    );
  }

  const skillLinks = profile.skill_links || {};
  const socialMap = {
    github: { label: "GitHub", value: profile.github, href: profile.github },
    email: { label: "Email", value: profile.email, href: `mailto:${profile.email}` },
    linkedin: { label: "LinkedIn", value: profile.linkedin, href: profile.linkedin },
  };
  const activeDetail = social ? socialMap[social] : null;

  const copyText = (val) => {
    if (!val) return;
    navigator.clipboard.writeText(val);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  // --- Profile & Education ---
  const saveProfile = async (e) => {
    e.preventDefault();
    const res = await fetch(`${API}/api/profile`, {
      method: "PUT",
      headers: authHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify(profileForm),
    });
    if (await handleMutationResponse(res)) {
      setProfile(await res.json());
      setStatusNote("Saved to database.");
    }
  };

  const uploadAsset = async (endpoint, extraFields, file) => {
    if (!file) return;
    const fd = new FormData();
    Object.entries(extraFields).forEach(([k, v]) => fd.append(k, v));
    fd.append("file", file);
    const res = await fetch(`${API}${endpoint}`, {
      method: "POST",
      headers: authHeaders(),
      body: fd,
    });
    if (await handleMutationResponse(res)) {
      setStatusNote("Uploaded and saved to database.");
      setAssetVersion(Date.now());
      loadAll();
    }
  };

  const saveEducation = async (e) => {
    e.preventDefault();
    const isEdit = editingEduIndex !== null;
    const url = isEdit ? `${API}/api/education/${editingEduIndex}` : `${API}/api/education`;
    const method = isEdit ? "PUT" : "POST";
    const res = await fetch(url, {
      method,
      headers: authHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify(eduForm),
    });
    if (await handleMutationResponse(res)) {
      setProfile(await res.json());
      setEduForm({ degree: "", institution: "", period: "" });
      setEditingEduIndex(null);
      setStatusNote(isEdit ? "Education updated in database." : "Education added to database.");
    }
  };

  const startEditEducation = (idx, item) => {
    setOpenPanel("profile");
    setEditingEduIndex(idx);
    setEduForm({
      degree: item.degree || "",
      institution: item.institution || "",
      period: item.period || "",
    });
  };

  const removeEducation = async (idx) => {
    const res = await fetch(`${API}/api/education/${idx}`, {
      method: "DELETE",
      headers: authHeaders(),
    });
    if (await handleMutationResponse(res)) {
      setProfile(await res.json());
      if (editingEduIndex === idx) {
        setEditingEduIndex(null);
        setEduForm({ degree: "", institution: "", period: "" });
      }
    }
  };

  // --- Skills & Custom Skill URL ---
  const addSkill = async (e) => {
    e.preventDefault();
    const category =
      skillForm.category === "__new__"
        ? skillForm.customCategory.trim()
        : skillForm.category;
    const skillName = skillForm.skill.trim();
    if (!category || !skillName) return;

    const res = await fetch(`${API}/api/skills`, {
      method: "POST",
      headers: authHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({ category, skill: skillName }),
    });
    if (!(await handleMutationResponse(res))) return;

    let updatedProfile = await res.json();
    let nextLinks = { ...(profile.skill_links || {}) };

    if (skillForm.customUrl.trim()) {
      const linkRes = await fetch(`${API}/api/skill-links`, {
        method: "POST",
        headers: authHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ skill: skillName, url: skillForm.customUrl.trim() }),
      });
      if (await handleMutationResponse(linkRes)) {
        const linkData = await linkRes.json();
        nextLinks = linkData.skill_links || nextLinks;
      }
    }

    setProfile((prev) => ({
      ...prev,
      skills: updatedProfile.skills || prev.skills,
      skill_links: nextLinks,
    }));
    setSkillForm({ category, customCategory: "", skill: "", customUrl: "" });
    setOpenPanel(null);
  };

  const openSkillEditor = () => {
    if (openPanel === "editSkill") {
      setOpenPanel(null);
      return;
    }
    const keys = Object.keys(profile.skills || {});
    const firstCat = keys[0] || "";
    const firstSkill = (profile.skills?.[firstCat] || [])[0] || "";
    setEditingSkill({
      category: firstCat,
      oldSkill: firstSkill,
      newSkill: firstSkill,
      customUrl: skillLinks[firstSkill] || "",
    });
    setOpenPanel("editSkill");
  };

  const saveEditedSkill = async (e) => {
    e.preventDefault();
    const trimmedNew = editingSkill.newSkill.trim();
    if (!editingSkill.category || !editingSkill.oldSkill || !trimmedNew) return;

    const res = await fetch(`${API}/api/skills`, {
      method: "PUT",
      headers: authHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({
        category: editingSkill.category,
        old_skill: editingSkill.oldSkill,
        new_skill: trimmedNew,
      }),
    });
    if (!(await handleMutationResponse(res))) return;

    const skillData = await res.json();
    let nextLinks = skillData.skill_links || { ...(profile.skill_links || {}) };

    const linkRes = await fetch(`${API}/api/skill-links`, {
      method: "POST",
      headers: authHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({
        skill: trimmedNew,
        url: editingSkill.customUrl.trim(),
      }),
    });
    if (await handleMutationResponse(linkRes)) {
      const linkData = await linkRes.json();
      nextLinks = linkData.skill_links || nextLinks;
    }

    setProfile((prev) => ({
      ...prev,
      skills: skillData.skills,
      skill_links: nextLinks,
    }));
    setEditingSkill((prev) => ({
      ...prev,
      oldSkill: trimmedNew,
      newSkill: trimmedNew,
    }));
    setOpenPanel(null);
  };

  const removeSkill = async (category, skill) => {
    const res = await fetch(`${API}/api/skills`, {
      method: "DELETE",
      headers: authHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({ category, skill }),
    });
    if (await handleMutationResponse(res)) {
      const data = await res.json();
      setProfile((prev) => ({
        ...prev,
        skills: data.skills,
        skill_links: data.skill_links || prev.skill_links,
      }));
    }
  };

  // --- Projects ---
  const resetProjectForm = () => {
    setEditingProjectId(null);
    setProjectForm({
      title: "",
      category: "",
      summary: "",
      highlights: "",
      tech_tags: "",
      github_url: "",
      demo_url: "",
    });
  };

  const saveProject = async (e) => {
    e.preventDefault();
    const payload = {
      ...projectForm,
      highlights: projectForm.highlights.split("\n").map((s) => s.trim()).filter(Boolean),
      tech_tags: projectForm.tech_tags.split(",").map((s) => s.trim()).filter(Boolean),
    };
    const isEdit = Boolean(editingProjectId);
    const res = await fetch(
      isEdit ? `${API}/api/projects/${editingProjectId}` : `${API}/api/projects`,
      {
        method: isEdit ? "PUT" : "POST",
        headers: authHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify(payload),
      }
    );
    if (await handleMutationResponse(res)) {
      const saved = await res.json();
      if (isEdit) {
        setProjects((prev) => prev.map((item) => (item._id === saved._id ? saved : item)));
      } else {
        setProjects((prev) => [...prev, saved]);
      }
      resetProjectForm();
      setOpenPanel(null);
    }
  };

  const startEditProject = (p) => {
    setOpenPanel("project");
    setEditingProjectId(p._id);
    setProjectForm({
      title: p.title || "",
      category: p.category || "",
      summary: p.summary || "",
      highlights: (p.highlights || []).join("\n"),
      tech_tags: (p.tech_tags || []).join(", "),
      github_url: p.github_url || "",
      demo_url: p.demo_url || "",
    });
  };

  const removeProject = async (id) => {
    const res = await fetch(`${API}/api/projects/${id}`, {
      method: "DELETE",
      headers: authHeaders(),
    });
    if (await handleMutationResponse(res)) {
      setProjects((prev) => prev.filter((item) => item._id !== id));
      if (editingProjectId === id) resetProjectForm();
    }
  };

  // --- Certificates ---
  const resetCertForm = () => {
    setEditingCertId(null);
    setCertForm({ name: "", issuer: "", issue_date: "", credential_url: "" });
  };

  const saveCertificate = async (e) => {
    e.preventDefault();
    const isEdit = Boolean(editingCertId);
    const res = await fetch(
      isEdit ? `${API}/api/certificates/${editingCertId}` : `${API}/api/certificates`,
      {
        method: isEdit ? "PUT" : "POST",
        headers: authHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify(certForm),
      }
    );
    if (await handleMutationResponse(res)) {
      const saved = await res.json();
      if (isEdit) {
        setCertificates((prev) => prev.map((item) => (item._id === saved._id ? saved : item)));
      } else {
        setCertificates((prev) => [...prev, saved]);
      }
      resetCertForm();
      setOpenPanel(null);
    }
  };

  const startEditCert = (c) => {
    setOpenPanel("cert");
    setEditingCertId(c._id);
    setCertForm({
      name: c.name || "",
      issuer: c.issuer || "",
      issue_date: c.issue_date || "",
      credential_url: c.credential_url || "",
    });
  };

  const removeCertificate = async (id) => {
    const res = await fetch(`${API}/api/certificates/${id}`, {
      method: "DELETE",
      headers: authHeaders(),
    });
    if (await handleMutationResponse(res)) {
      setCertificates((prev) => prev.filter((item) => item._id !== id));
      if (editingCertId === id) resetCertForm();
    }
  };

  // --- Contact ---
  const sendContact = async (e) => {
    e.preventDefault();
    const res = await fetch(`${API}/api/contact`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(contact),
    });
    if (res.ok) {
      setContact({ name: "", email: "", message: "" });
      setContactNote("Saved to database.");
    }
  };

  const categories = ["All", ...new Set(projects.map((p) => p.category).filter(Boolean))];
  const visibleProjects =
    filter === "All" ? projects : projects.filter((p) => p.category === filter);

  const skillCategories = Object.keys(profile.skills || {});
  const categorySkills = profile.skills?.[editingSkill.category] || [];

  return (
    <>
      <header className="nav">
        <div className="nav-inner">
          <a href="#about" className="brand">{profile.full_name}</a>
          <nav className="nav-menu">
            <a href="#about">About</a>
            <a href="#skills">Skills</a>
            <a href="#projects">Projects</a>
            <a href="#certificates">Certificates</a>
            <a href="#contact">Contact</a>
            <button
              type="button"
              className={`btn ${openPanel === "profile" ? "active" : ""}`}
              onClick={() => {
                setStatusNote("");
                setAuthError("");
                setOpenPanel(openPanel === "profile" ? null : "profile");
              }}
            >
              Profile Info
            </button>
          </nav>
        </div>
      </header>

      <main className="wrap">
        {authError && (
          <div className="auth-banner" style={{ marginTop: "1.25rem" }}>
            <span>{authError}</span>
          </div>
        )}

        {openPanel === "profile" && (
          <div className="mini-form" style={{ marginTop: "1.5rem" }}>
            <div className="field span-2">
              <label htmlFor="pf-admin-token">Admin Write Token (X-Admin-Token)</label>
              <input
                id="pf-admin-token"
                type="password"
                className="input"
                value={adminToken}
                onChange={(e) => updateAdminToken(e.target.value)}
                placeholder="Enter ADMIN_TOKEN when write-protection is enabled"
              />
            </div>

            <form
              onSubmit={saveProfile}
              className="span-2"
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 250px), 1fr))",
                gap: "1rem",
              }}
            >
              <div className="field">
                <label htmlFor="pf-name">Full Name</label>
                <input
                  id="pf-name"
                  className="input"
                  value={profileForm.full_name}
                  onChange={(e) => setProfileForm({ ...profileForm, full_name: e.target.value })}
                />
              </div>

              <div className="field">
                <label htmlFor="pf-headline">Headline / Role</label>
                <input
                  id="pf-headline"
                  className="input"
                  value={profileForm.headline}
                  onChange={(e) => setProfileForm({ ...profileForm, headline: e.target.value })}
                />
              </div>

              <div className="field">
                <label htmlFor="pf-location">Location</label>
                <input
                  id="pf-location"
                  className="input"
                  value={profileForm.location}
                  onChange={(e) => setProfileForm({ ...profileForm, location: e.target.value })}
                />
              </div>

              <div className="field">
                <label htmlFor="pf-email">Email Address</label>
                <input
                  id="pf-email"
                  className="input"
                  type="email"
                  value={profileForm.email}
                  onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
                />
              </div>

              <div className="field">
                <label htmlFor="pf-github">GitHub URL</label>
                <input
                  id="pf-github"
                  className="input"
                  value={profileForm.github}
                  onChange={(e) => setProfileForm({ ...profileForm, github: e.target.value })}
                />
              </div>

              <div className="field">
                <label htmlFor="pf-linkedin">LinkedIn URL</label>
                <input
                  id="pf-linkedin"
                  className="input"
                  value={profileForm.linkedin}
                  onChange={(e) => setProfileForm({ ...profileForm, linkedin: e.target.value })}
                />
              </div>

              <div className="field span-2">
                <label htmlFor="pf-bio">Bio</label>
                <textarea
                  id="pf-bio"
                  className="textarea"
                  rows="2"
                  value={profileForm.bio}
                  onChange={(e) => setProfileForm({ ...profileForm, bio: e.target.value })}
                />
              </div>

              <div className="field">
                <label htmlFor="pf-avatar">Profile Photo / Avatar</label>
                <label htmlFor="pf-avatar" className="file-glass">
                  <span className="file-glass-btn">Choose Photo</span>
                  <span className="file-glass-text">
                    {profile.avatar_url ? profile.avatar_url : ""}
                  </span>
                  <input
                    id="pf-avatar"
                    type="file"
                    accept="image/*"
                    onChange={(e) =>
                      uploadAsset("/api/upload/profile-asset", { asset_type: "avatar" }, e.target.files[0])
                    }
                  />
                </label>
              </div>

              <div className="field">
                <label htmlFor="pf-resume">Resume File</label>
                <label htmlFor="pf-resume" className="file-glass">
                  <span className="file-glass-btn">Choose Resume</span>
                  <span className="file-glass-text">
                    {profile.resume_url ? profile.resume_url : ""}
                  </span>
                  <input
                    id="pf-resume"
                    type="file"
                    accept=".pdf,.doc,.docx"
                    onChange={(e) =>
                      uploadAsset("/api/upload/profile-asset", { asset_type: "resume" }, e.target.files[0])
                    }
                  />
                </label>
              </div>

              <div className="span-2 actions">
                <button type="submit" className="btn btn-accent">Save Profile</button>
                <button type="button" className="btn" onClick={() => setOpenPanel(null)}>Close</button>
                {statusNote && <span className="msg">{statusNote}</span>}
              </div>
            </form>

            <form
              onSubmit={saveEducation}
              className="span-2"
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 220px), 1fr))",
                gap: "1rem",
                borderTop: "1px solid var(--line)",
                paddingTop: "1.15rem",
              }}
            >
              <div className="field">
                <label>{editingEduIndex !== null ? "Edit Degree / Course" : "Add Degree / Course"}</label>
                <input
                  className="input"
                  value={eduForm.degree}
                  onChange={(e) => setEduForm({ ...eduForm, degree: e.target.value })}
                  required
                />
              </div>
              <div className="field">
                <label>Institution</label>
                <input
                  className="input"
                  value={eduForm.institution}
                  onChange={(e) => setEduForm({ ...eduForm, institution: e.target.value })}
                  required
                />
              </div>
              <div className="field">
                <label>Period / Status</label>
                <input
                  className="input"
                  value={eduForm.period}
                  onChange={(e) => setEduForm({ ...eduForm, period: e.target.value })}
                  required
                />
              </div>
              <div className="span-2 actions">
                <button type="submit" className="btn btn-accent">
                  {editingEduIndex !== null ? "Update Education" : "Add Education"}
                </button>
                {editingEduIndex !== null && (
                  <button
                    type="button"
                    className="btn"
                    onClick={() => {
                      setEditingEduIndex(null);
                      setEduForm({ degree: "", institution: "", period: "" });
                    }}
                  >
                    Cancel Edit
                  </button>
                )}
              </div>
            </form>
          </div>
        )}

        <section id="about">
          <div className="hero">
            <div>
              {profile.location && (
                <p style={{ fontSize: "0.88rem", color: "var(--muted)" }}>{profile.location}</p>
              )}
              {profile.full_name && <h1>{profile.full_name}</h1>}
              {profile.headline && <p className="role">{profile.headline}</p>}
              {profile.bio && <p className="bio">{profile.bio}</p>}

              <div className="actions">
                {profile.github && (
                  <button
                    type="button"
                    className={`btn ${social === "github" ? "active" : ""}`}
                    onClick={() => setSocial(social === "github" ? null : "github")}
                  >
                    GitHub
                  </button>
                )}
                {profile.email && (
                  <button
                    type="button"
                    className={`btn ${social === "email" ? "active" : ""}`}
                    onClick={() => setSocial(social === "email" ? null : "email")}
                  >
                    Email
                  </button>
                )}
                {profile.linkedin && (
                  <button
                    type="button"
                    className={`btn ${social === "linkedin" ? "active" : ""}`}
                    onClick={() => setSocial(social === "linkedin" ? null : "linkedin")}
                  >
                    LinkedIn
                  </button>
                )}
                {profile.resume_url && (
                  <a
                    href={`${API}${profile.resume_url}?v=${assetVersion}`}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-accent"
                  >
                    Resume
                  </a>
                )}
                <button
                  type="button"
                  className="btn"
                  onClick={() => setOpenPanel(openPanel === "profile" ? null : "profile")}
                >
                  Edit Profile
                </button>
              </div>

              {activeDetail && activeDetail.value && (
                <div className="detail-bar">
                  <span><strong>{activeDetail.label}:</strong></span>
                  <code>{activeDetail.value}</code>
                  <button type="button" className="btn" onClick={() => copyText(activeDetail.value)}>
                    {copied ? "Copied" : "Copy"}
                  </button>
                  <a href={activeDetail.href} target="_blank" rel="noreferrer">Open →</a>
                </div>
              )}
            </div>

            {profile.avatar_url && (
              <div className="avatar">
                <img
                  src={`${API}${profile.avatar_url}?v=${assetVersion}`}
                  alt={profile.full_name || "Profile"}
                />
              </div>
            )}
          </div>

          {(profile.education || []).length > 0 && (
            <div className="edu-row">
              {profile.education.map((e, i) => (
                <div className="card" key={i} style={{ display: "flex", flexDirection: "column" }}>
                  <h4>{e.degree}</h4>
                  <p>{e.institution}</p>
                  <p style={{ fontSize: "0.82rem", marginTop: "0.2rem" }}>{e.period}</p>
                  <div className="card-foot">
                    <button type="button" className="btn-link-action" onClick={() => startEditEducation(i, e)}>
                      Edit
                    </button>
                    <button type="button" className="btn-link-action danger" onClick={() => removeEducation(i)}>
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section id="skills">
          <div className="sec-top">
            <h2>Skills</h2>
            <div className="actions">
              <button
                type="button"
                className="btn btn-accent"
                onClick={() => setOpenPanel(openPanel === "skill" ? null : "skill")}
              >
                {openPanel === "skill" ? "Close" : "+ Add Skill"}
              </button>
              <button
                type="button"
                className="btn btn-accent"
                onClick={openSkillEditor}
              >
                {openPanel === "editSkill" ? "Close" : "Edit"}
              </button>
            </div>
          </div>

          {openPanel === "skill" && (
            <form className="mini-form" onSubmit={addSkill}>
              <div className="field">
                <label>Category</label>
                <select
                  className="select"
                  value={skillForm.category}
                  onChange={(e) => setSkillForm({ ...skillForm, category: e.target.value })}
                >
                  {skillCategories.map((c) => <option key={c} value={c}>{c}</option>)}
                  <option value="__new__">New category</option>
                </select>
              </div>
              {skillForm.category === "__new__" && (
                <div className="field">
                  <label>New Category Name</label>
                  <input
                    className="input"
                    value={skillForm.customCategory}
                    onChange={(e) => setSkillForm({ ...skillForm, customCategory: e.target.value })}
                    required
                  />
                </div>
              )}
              <div className="field">
                <label>Skill Name</label>
                <input
                  className="input"
                  value={skillForm.skill}
                  onChange={(e) => setSkillForm({ ...skillForm, skill: e.target.value })}
                  required
                />
              </div>
              <div className="field">
                <label>Custom URL Override</label>
                <input
                  className="input"
                  value={skillForm.customUrl}
                  onChange={(e) => setSkillForm({ ...skillForm, customUrl: e.target.value })}
                  placeholder="https://www.geeksforgeeks.org/..."
                />
              </div>
              <div className="span-2 actions">
                <button type="submit" className="btn btn-accent">Save Skill</button>
              </div>
            </form>
          )}

          {openPanel === "editSkill" && (
            <form className="mini-form" onSubmit={saveEditedSkill}>
              <div className="field">
                <label>Category</label>
                <select
                  className="select"
                  value={editingSkill.category}
                  onChange={(e) => {
                    const nextCat = e.target.value;
                    const nextSkill = (profile.skills?.[nextCat] || [])[0] || "";
                    setEditingSkill({
                      category: nextCat,
                      oldSkill: nextSkill,
                      newSkill: nextSkill,
                      customUrl: skillLinks[nextSkill] || "",
                    });
                  }}
                >
                  {skillCategories.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label>Select Skill</label>
                <select
                  className="select"
                  value={editingSkill.oldSkill}
                  onChange={(e) => {
                    const chosen = e.target.value;
                    setEditingSkill({
                      ...editingSkill,
                      oldSkill: chosen,
                      newSkill: chosen,
                      customUrl: skillLinks[chosen] || "",
                    });
                  }}
                >
                  {categorySkills.map((item) => (
                    <option key={item} value={item}>{item}</option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label>Updated Skill Name</label>
                <input
                  className="input"
                  value={editingSkill.newSkill}
                  onChange={(e) => setEditingSkill({ ...editingSkill, newSkill: e.target.value })}
                  required
                />
              </div>

              <div className="field">
                <label>Custom URL Override</label>
                <input
                  className="input"
                  value={editingSkill.customUrl}
                  onChange={(e) => setEditingSkill({ ...editingSkill, customUrl: e.target.value })}
                  placeholder="https://www.geeksforgeeks.org/..."
                />
              </div>

              <div className="span-2 actions">
                <button type="submit" className="btn btn-accent">Save Changes</button>
                {editingSkill.oldSkill && (
                  <button
                    type="button"
                    className="btn"
                    onClick={() => removeSkill(editingSkill.category, editingSkill.oldSkill)}
                  >
                    Remove Skill
                  </button>
                )}
              </div>
            </form>
          )}

          <div className="skills-grid">
            {Object.entries(profile.skills || {}).map(([cat, list]) => (
              <div className="card" key={cat}>
                <h3>{cat}</h3>
                <div className="chips">
                  {list.map((s) => (
                    <a
                      key={s}
                      href={getSkillTargetUrl(s, skillLinks)}
                      target="_blank"
                      rel="noreferrer"
                      className="chip chip-link"
                    >
                      {s}
                    </a>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section id="projects">
          <div className="sec-top">
            <h2>Projects</h2>
            <button
              type="button"
              className="btn btn-accent"
              onClick={() => {
                if (openPanel === "project") {
                  resetProjectForm();
                  setOpenPanel(null);
                } else {
                  resetProjectForm();
                  setOpenPanel("project");
                }
              }}
            >
              {openPanel === "project" ? "Close" : "+ Add Project"}
            </button>
          </div>

          {openPanel === "project" && (
            <form className="mini-form" onSubmit={saveProject}>
              <div className="field">
                <label>Project Title</label>
                <input
                  className="input"
                  value={projectForm.title}
                  onChange={(e) => setProjectForm({ ...projectForm, title: e.target.value })}
                  required
                />
              </div>
              <div className="field">
                <label>Category</label>
                <input
                  className="input"
                  value={projectForm.category}
                  onChange={(e) => setProjectForm({ ...projectForm, category: e.target.value })}
                  required
                />
              </div>
              <div className="field">
                <label>Tech Tags</label>
                <input
                  className="input"
                  value={projectForm.tech_tags}
                  onChange={(e) => setProjectForm({ ...projectForm, tech_tags: e.target.value })}
                />
              </div>
              <div className="field">
                <label>GitHub URL</label>
                <input
                  className="input"
                  value={projectForm.github_url}
                  onChange={(e) => setProjectForm({ ...projectForm, github_url: e.target.value })}
                />
              </div>
              <div className="field span-2">
                <label>Short Summary</label>
                <input
                  className="input"
                  value={projectForm.summary}
                  onChange={(e) => setProjectForm({ ...projectForm, summary: e.target.value })}
                  required
                />
              </div>
              <div className="field span-2">
                <label>Highlights (one per line)</label>
                <textarea
                  className="textarea"
                  rows="2"
                  value={projectForm.highlights}
                  onChange={(e) => setProjectForm({ ...projectForm, highlights: e.target.value })}
                />
              </div>
              <div className="span-2 actions">
                <button type="submit" className="btn btn-accent">
                  {editingProjectId ? "Update Project" : "Save Project"}
                </button>
                {editingProjectId && (
                  <button type="button" className="btn" onClick={resetProjectForm}>
                    Cancel Edit
                  </button>
                )}
              </div>
            </form>
          )}

          {categories.length > 1 && (
            <div className="filters">
              {categories.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={`btn ${filter === c ? "active" : ""}`}
                  onClick={() => setFilter(c)}
                >
                  {c}
                </button>
              ))}
            </div>
          )}

          <div className="grid-2">
            {visibleProjects.map((p) => (
              <article className="card" key={p._id} style={{ display: "flex", flexDirection: "column" }}>
                {p.screenshot_url && (
                  <img
                    src={`${API}${p.screenshot_url}?v=${assetVersion}`}
                    alt={p.title}
                    className="proj-img"
                  />
                )}
                <span className="meta">{p.category}</span>
                <h4>{p.title}</h4>
                <p>{p.summary}</p>
                {p.highlights?.length > 0 && (
                  <ul>{p.highlights.map((h, i) => <li key={i}>{h}</li>)}</ul>
                )}
                <div className="chips">
                  {(p.tech_tags || []).map((t) => <span className="chip" key={t}>{t}</span>)}
                </div>

                {p.slug && (
                  <div className="field" style={{ marginTop: "0.85rem" }}>
                    <label htmlFor={`proj-shot-${p._id}`}>Project Screenshot</label>
                    <label htmlFor={`proj-shot-${p._id}`} className="file-glass">
                      <span className="file-glass-btn">Upload Screenshot</span>
                      <span className="file-glass-text">
                        {p.screenshot_url ? p.screenshot_url : ""}
                      </span>
                      <input
                        id={`proj-shot-${p._id}`}
                        type="file"
                        accept="image/*"
                        onChange={(e) =>
                          uploadAsset(
                            "/api/upload/project-screenshot",
                            { slug: p.slug },
                            e.target.files[0]
                          )
                        }
                      />
                    </label>
                  </div>
                )}

                <div className="card-foot">
                  {p.github_url && <a href={p.github_url} target="_blank" rel="noreferrer">GitHub →</a>}
                  {p.demo_url && <a href={p.demo_url} target="_blank" rel="noreferrer">Demo →</a>}
                </div>
                <div className="card-subfoot">
                  <button type="button" className="btn-link-action" onClick={() => startEditProject(p)}>
                    Edit
                  </button>
                  <button type="button" className="btn-link-action danger" onClick={() => removeProject(p._id)}>
                    Remove
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section id="certificates">
          <div className="sec-top">
            <h2>Certificates</h2>
            <button
              type="button"
              className="btn btn-accent"
              onClick={() => {
                if (openPanel === "cert") {
                  resetCertForm();
                  setOpenPanel(null);
                } else {
                  resetCertForm();
                  setOpenPanel("cert");
                }
              }}
            >
              {openPanel === "cert" ? "Close" : "+ Add Certificate"}
            </button>
          </div>

          {openPanel === "cert" && (
            <form className="mini-form" onSubmit={saveCertificate}>
              <div className="field">
                <label>Certificate Name</label>
                <input
                  className="input"
                  value={certForm.name}
                  onChange={(e) => setCertForm({ ...certForm, name: e.target.value })}
                  required
                />
              </div>
              <div className="field">
                <label>Issuing Organization</label>
                <input
                  className="input"
                  value={certForm.issuer}
                  onChange={(e) => setCertForm({ ...certForm, issuer: e.target.value })}
                  required
                />
              </div>
              <div className="field">
                <label>Issue Date / Status</label>
                <input
                  className="input"
                  value={certForm.issue_date}
                  onChange={(e) => setCertForm({ ...certForm, issue_date: e.target.value })}
                  required
                />
              </div>
              <div className="field">
                <label>Verification URL</label>
                <input
                  className="input"
                  value={certForm.credential_url}
                  onChange={(e) => setCertForm({ ...certForm, credential_url: e.target.value })}
                />
              </div>
              <div className="span-2 actions">
                <button type="submit" className="btn btn-accent">
                  {editingCertId ? "Update Certificate" : "Save Certificate"}
                </button>
                {editingCertId && (
                  <button type="button" className="btn" onClick={resetCertForm}>
                    Cancel Edit
                  </button>
                )}
              </div>
            </form>
          )}

          <div className="cert-grid">
            {certificates.map((c) => (
              <div className="card cert-card" key={c._id}>
                <h4>{c.name}</h4>
                <p style={{ color: "var(--accent)", fontWeight: 600 }}>{c.issuer}</p>
                <p style={{ fontSize: "0.84rem" }}>{c.issue_date}</p>

                {c.slug && (
                  <div className="field" style={{ marginTop: "0.85rem" }}>
                    <label htmlFor={`cert-file-${c._id}`}>Certificate Attachment</label>
                    <label htmlFor={`cert-file-${c._id}`} className="file-glass">
                      <span className="file-glass-btn">Upload File</span>
                      <span className="file-glass-text">
                        {c.document_url ? c.document_url : ""}
                      </span>
                      <input
                        id={`cert-file-${c._id}`}
                        type="file"
                        accept=".pdf,.png,.jpg,.jpeg,.webp"
                        onChange={(e) =>
                          uploadAsset(
                            "/api/upload/certificate-file",
                            { slug: c.slug },
                            e.target.files[0]
                          )
                        }
                      />
                    </label>
                  </div>
                )}

                <div className="card-foot">
                  {c.credential_url && <a href={c.credential_url} target="_blank" rel="noreferrer">Verify →</a>}
                  {c.document_url && (
                    <a
                      href={`${API}${c.document_url}?v=${assetVersion}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      File →
                    </a>
                  )}
                  <button type="button" className="btn-link-action" onClick={() => startEditCert(c)}>
                    Edit
                  </button>
                  <button type="button" className="btn-link-action danger" onClick={() => removeCertificate(c._id)}>
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section id="contact">
          <div className="sec-top">
            <h2>Contact</h2>
          </div>
          <div className="contact-box">
            <div className="card">
              {profile.location && (
                <p><strong>Location:</strong> {profile.location}</p>
              )}
              {profile.email && (
                <p style={{ marginTop: profile.location ? "0.5rem" : 0 }}>
                  <strong>Email:</strong> {profile.email}
                </p>
              )}
            </div>
            <form className="mini-form" style={{ marginBottom: 0 }} onSubmit={sendContact}>
              <div className="field">
                <label>Your Name</label>
                <input
                  className="input"
                  value={contact.name}
                  onChange={(e) => setContact({ ...contact, name: e.target.value })}
                  required
                />
              </div>
              <div className="field">
                <label>Your Email</label>
                <input
                  className="input"
                  type="email"
                  value={contact.email}
                  onChange={(e) => setContact({ ...contact, email: e.target.value })}
                  required
                />
              </div>
              <div className="field span-2">
                <label>Message</label>
                <textarea
                  className="textarea"
                  rows="3"
                  value={contact.message}
                  onChange={(e) => setContact({ ...contact, message: e.target.value })}
                  required
                />
              </div>
              <div className="span-2 actions">
                <button type="submit" className="btn btn-accent">Send Message</button>
                {contactNote && <span className="msg">{contactNote}</span>}
              </div>
            </form>
          </div>
        </section>
      </main>

      <footer>
        {profile.full_name ? `© ${new Date().getFullYear()} ${profile.full_name}` : `© ${new Date().getFullYear()}`}
      </footer>
    </>
  );
}