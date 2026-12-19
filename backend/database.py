import os
from pymongo import MongoClient
from dotenv import load_dotenv

load_dotenv()

MONGO_URI = os.getenv("MONGO_URI", "mongodb://localhost:27017")
DB_NAME = os.getenv("DB_NAME", "jeevan_portfolio")

client = MongoClient(MONGO_URI)
db = client[DB_NAME]

profile_collection = db["profile"]
projects_collection = db["projects"]
certificates_collection = db["certificates"]
messages_collection = db["messages"]