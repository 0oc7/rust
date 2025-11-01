#!/usr/bin/env python3
"""
Generate secure secrets for the Rust Detection System
Run this script to generate new SECRET_KEY for your .env file
"""

import secrets
import string
import os
from pathlib import Path


def generate_secret_key(length=64):
    """Generate a secure random secret key"""
    return secrets.token_hex(length)


def generate_password(length=16):
    """Generate a secure random password"""
    alphabet = string.ascii_letters + string.digits + string.punctuation
    password = ''.join(secrets.choice(alphabet) for _ in range(length))
    return password


def update_env_file():
    """Update or create .env file with new secrets"""
    env_file = Path('.env')
    
    # Generate new secrets
    secret_key = generate_secret_key()
    
    # Read existing .env or create new one
    if env_file.exists():
        with open(env_file, 'r') as f:
            lines = f.readlines()
        
        # Update SECRET_KEY if exists
        updated = False
        for i, line in enumerate(lines):
            if line.startswith('SECRET_KEY='):
                lines[i] = f'SECRET_KEY={secret_key}\n'
                updated = True
                break
        
        if not updated:
            lines.append(f'\n# Security\nSECRET_KEY={secret_key}\n')
        
        with open(env_file, 'w') as f:
            f.writelines(lines)
        
        print("✅ Updated .env file with new SECRET_KEY")
    else:
        # Create new .env file with defaults
        env_content = f"""# Database Configuration
DB_USER=root
DB_PASS=your_secure_password_here
DB_HOST=localhost
DB_NAME=rust_project

# Security
SECRET_KEY={secret_key}

# Flask Configuration
FLASK_DEBUG=False
FLASK_HOST=0.0.0.0
FLASK_PORT=5000

# CORS Origins (comma-separated)
CORS_ORIGINS=*
"""
        
        with open(env_file, 'w') as f:
            f.write(env_content)
        
        print("✅ Created new .env file")
        print("⚠️  Please update DB_PASS with your actual database password")
    
    return secret_key


def main():
    """Main function"""
    print("=" * 60)
    print("🔐 Rust Detection System - Secret Generator")
    print("=" * 60)
    print()
    
    # Generate and display secrets
    secret_key = update_env_file()
    
    print()
    print("Generated Secrets:")
    print("-" * 60)
    print(f"SECRET_KEY: {secret_key}")
    print("-" * 60)
    print()
    
    # Generate sample database password
    db_password = generate_password(20)
    print("Sample Database Password (optional):")
    print("-" * 60)
    print(f"DB_PASS: {db_password}")
    print("-" * 60)
    print()
    
    print("📝 Notes:")
    print("  1. SECRET_KEY has been added to your .env file")
    print("  2. Make sure to update DB_PASS in .env with your actual password")
    print("  3. Never commit .env file to version control")
    print("  4. Keep these secrets safe and secure")
    print()
    print("✅ Done!")


if __name__ == '__main__':
    main()