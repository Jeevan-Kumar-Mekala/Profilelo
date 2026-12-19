from database import (
    profile_collection,
    projects_collection,
    certificates_collection,
)


def seed_database():
    # Clear existing seed data to prevent duplicates
    profile_collection.delete_many({})
    projects_collection.delete_many({})
    certificates_collection.delete_many({})

    # 1. Profile, Education & Skills
    profile_data = {
        "full_name": "Jeevan Kumar Mekala",
        "headline": "Software Developer & AI Systems Engineer",
        "bio": (
            "Computer Science graduate and M.Tech student based in Hyderabad, focused on "
            "building full-stack web applications, cross-platform mobile apps, and local/cloud "
            "LLM workflows."
        ),
        "location": "Hyderabad, Telangana, India",
        "email": "jeevankumarmekala@example.com",
        "github": "https://github.com/Vimmysham",
        "linkedin": "https://linkedin.com/in/jeevan-kumar-mekala",
        "avatar_url": "",
        "resume_url": "",
        "education": [
            {
                "degree": "B.E. in Computer Science",
                "institution": "Matrusri Engineering College",
                "period": "Graduated 2026",
            },
            {
                "degree": "Intermediate (10+2)",
                "institution": "Sri Chaitanya Junior College",
                "period": "Completed",
            },
            {
                "degree": "Secondary School",
                "institution": "Bhashyam Blooms The School",
                "period": "Completed",
            },
        ],
        "skills": {
            "Languages": ["Python", "Java", "C", "JavaScript"],
            "Frontend": ["HTML", "CSS", "React", "React Native"],
            "Backend & Databases": ["Firebase", "Firestore", "MySQL", "MongoDB"],
            "AI & Machine Learning": [
                "LLM Integration (Ollama, Mistral, Gemini)",
                "Prompt Engineering",
            ],
            "Platforms, OS & Infra": [
                "Git",
                "GitHub",
                "VS Code",
                "PyCharm",
                "Streamlit",
                "Windows",
                "Linux",
                "Networking & Hardware",
            ],
        },
    }
    profile_collection.insert_one(profile_data)

    # 2. Projects Data
    projects_data = [
        {
            "slug": "attendo",
            "title": "Geolocation-Based Attendance Tracker (Attendo)",
            "category": "Mobile App",
            "summary": "Cross-platform mobile app automating attendance tracking via real-time geolocation.",
            "highlights": [
                "Built using React Native and Firebase to automate attendance tracking via real-time geolocation.",
                "Integrated Firebase Authentication for secure user login workflows.",
                "Utilized Firebase Firestore to manage, sync, and store attendance records in real time.",
            ],
            "tech_tags": ["React Native", "Firebase", "Firestore", "JavaScript"],
            "github_url": "https://github.com/Vimmysham",
            "demo_url": "",
            "screenshot_url": "",
        },
        {
            "slug": "smart-crop",
            "title": "Smart Crop (SIH 2025 Prototype)",
            "category": "Mobile & AI",
            "summary": "Mobile application prototype focused on agricultural optimization and crop management.",
            "highlights": [
                "Developed for the Smart India Hackathon (SIH) 2025.",
                "Implemented image-based crop diagnostics and predictive recommendation workflows.",
                "Integrated external weather and agricultural data APIs.",
            ],
            "tech_tags": [
                "Image Analysis",
                "Predictive Algorithms",
                "Mobile Development",
                "API Integration",
            ],
            "github_url": "https://github.com/Vimmysham",
            "demo_url": "",
            "screenshot_url": "",
        },
        {
            "slug": "universal-domain-translator",
            "title": "Universal Domain Translator",
            "category": "AI & Prompt Engineering",
            "summary": "System prompt architecture for Gemini models to translate complex concepts between technical and non-technical domains.",
            "highlights": [
                "Engineered structured multi-constraint system prompts for Gemini models (November 2026).",
                "Preserves semantic accuracy while adapting vocabulary across engineering, business, and lay audiences.",
            ],
            "tech_tags": ["Gemini API", "Prompt Engineering", "LLM Architecture"],
            "github_url": "https://github.com/Vimmysham",
            "demo_url": "",
            "screenshot_url": "",
        },
    ]
    projects_collection.insert_many(projects_data)

    # 3. Certificates Data (Strictly verified items provided)
    certificates_data = [
        {
            "slug": "fullstack-python-ai",
            "name": "Full Stack Python with AI",
            "issuer": "Naresh i Technologies, Ameerpet",
            "issue_date": "Ongoing / Pursuing",
            "credential_url": "",
            "document_url": "",
        }
    ]
    certificates_collection.insert_many(certificates_data)

    print("Database seeded successfully.")


if __name__ == "__main__":
    seed_database()