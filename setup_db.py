import pymysql
import sys
from dotenv import load_dotenv
import os

# Load environment variables
load_dotenv()

# Database connection parameters
DB_HOST = os.getenv('DB_HOST', 'localhost')
DB_USER = os.getenv('DB_USER', 'root')
DB_PASS = os.getenv('DB_PASS', 'As120340560')
DB_NAME = os.getenv('DB_NAME', 'rust_project')

def create_database():
    """Create the database if it doesn't exist"""
    try:
        # Connect to MySQL server
        connection = pymysql.connect(
            host=DB_HOST,
            user=DB_USER,
            password=DB_PASS
        )
        
        with connection.cursor() as cursor:
            # Create database
            cursor.execute(f"CREATE DATABASE IF NOT EXISTS {DB_NAME} CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci")
            print(f"Database '{DB_NAME}' created or already exists.")
            
        connection.close()
        return True
        
    except Exception as e:
        print(f"Error creating database: {e}")
        return False

def test_connection():
    """Test connection to the database"""
    try:
        connection = pymysql.connect(
            host=DB_HOST,
            user=DB_USER,
            password=DB_PASS,
            database=DB_NAME
        )
        
        with connection.cursor() as cursor:
            cursor.execute("SELECT VERSION()")
            version = cursor.fetchone()
            print(f"Successfully connected to MySQL database. Version: {version[0]}")
            
        connection.close()
        return True
        
    except Exception as e:
        print(f"Error connecting to database: {e}")
        return False

if __name__ == "__main__":
    print("Setting up database for Rust Detector project...")
    
    if create_database():
        print("Database setup completed successfully!")
        
        if test_connection():
            print("Database connection test passed!")
        else:
            print("Database connection test failed!")
            sys.exit(1)
    else:
        print("Database setup failed!")
        sys.exit(1)