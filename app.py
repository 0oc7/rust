import os
import cv2
import numpy as np
import hashlib
import secrets
from datetime import datetime, timezone
from flask import Flask, request, jsonify, send_from_directory
from flask_sqlalchemy import SQLAlchemy
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address
from flask_cors import CORS
from werkzeug.utils import secure_filename
from dotenv import load_dotenv
import logging
from logging.handlers import RotatingFileHandler

# Load environment variables
load_dotenv()

# ==================== Configuration ====================
class Config:
    """Application configuration"""
    # Database
    DB_USER = os.getenv('DB_USER', 'root')
    DB_PASS = os.getenv('DB_PASS', 'As120340560')
    DB_HOST = os.getenv('DB_HOST', 'localhost')
    DB_NAME = os.getenv('DB_NAME', 'rust_project')
    
    SQLALCHEMY_DATABASE_URI = f"mysql+pymysql://{DB_USER}:{DB_PASS}@{DB_HOST}/{DB_NAME}?charset=utf8mb4"
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    SQLALCHEMY_ENGINE_OPTIONS = {
        'pool_size': 10,
        'pool_recycle': 3600,
        'pool_pre_ping': True,
    }
    
    # Security
    SECRET_KEY = os.getenv('SECRET_KEY', secrets.token_hex(32))
    MAX_CONTENT_LENGTH = 16 * 1024 * 1024  # 16MB
    
    # File Upload
    UPLOAD_FOLDER = 'uploads'
    PROCESSED_FOLDER = 'processed'
    ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg', 'gif', 'bmp', 'webp'}
    
    # Rate Limiting
    RATELIMIT_STORAGE_URL = "memory://"
    
    # CORS
    CORS_ORIGINS = os.getenv('CORS_ORIGINS', '*').split(',')

# ==================== Initialize Flask App ====================
app = Flask(__name__)
app.config.from_object(Config)

# Create directories
os.makedirs(Config.UPLOAD_FOLDER, exist_ok=True)
os.makedirs(Config.PROCESSED_FOLDER, exist_ok=True)

# ==================== Setup Logging ====================
if not app.debug:
    if not os.path.exists('logs'):
        os.mkdir('logs')
    
    file_handler = RotatingFileHandler(
        'logs/rust_detector.log',
        maxBytes=10240000,
        backupCount=10
    )
    file_handler.setFormatter(logging.Formatter(
        '%(asctime)s %(levelname)s: %(message)s [in %(pathname)s:%(lineno)d]'
    ))
    file_handler.setLevel(logging.INFO)
    app.logger.addHandler(file_handler)
    app.logger.setLevel(logging.INFO)
    app.logger.info('Rust Detector startup')

# ==================== Initialize Extensions ====================
db = SQLAlchemy(app)
CORS(app, resources={r"/api/*": {"origins": Config.CORS_ORIGINS}})

limiter = Limiter(
    app=app,
    key_func=get_remote_address,
    default_limits=["200 per day", "50 per hour"],
    storage_uri=Config.RATELIMIT_STORAGE_URL
)

# ==================== Database Models ====================
class Analysis(db.Model):
    """Analysis results model"""
    __tablename__ = 'analysis'
    
    id = db.Column(db.Integer, primary_key=True)
    filename = db.Column(db.String(255), nullable=False, index=True)
    processed_filename = db.Column(db.String(255), nullable=False)
    rust_percentage = db.Column(db.Float, nullable=False, index=True)
    severity = db.Column(db.String(50), nullable=False, index=True)
    recommendation = db.Column(db.Text, nullable=False)
    timestamp = db.Column(
        db.DateTime,
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
        index=True
    )
    total_pixels = db.Column(db.Integer, nullable=False)
    rust_pixels = db.Column(db.Integer, nullable=False)
    rust_areas = db.Column(db.Integer, nullable=False, default=0)
    file_hash = db.Column(db.String(64), nullable=True, index=True)
    is_deleted = db.Column(db.Boolean, default=False, nullable=False, index=True)
    
    def to_dict(self):
        """Convert model to dictionary"""
        return {
            "id": self.id,
            "filename": self.filename,
            "image_url": f"/uploads/{self.filename}",
            "result_url": f"/processed/{self.processed_filename}",
            "result_image_url": f"/processed/{self.processed_filename}",
            "rust_percentage": round(self.rust_percentage, 2),
            "severity": self.severity,
            "rust_area": self.rust_pixels,
            "total_pixels": self.total_pixels,
            "rust_pixels": self.rust_pixels,
            "rust_areas": self.rust_areas,
            "recommendation": self.recommendation,
            "timestamp": self.timestamp.isoformat(),
            "date": self.timestamp.strftime('%Y/%m/%d'),
            "time": self.timestamp.strftime('%H:%M:%S'),
        }
    
    def __repr__(self):
        return f'<Analysis {self.id}: {self.filename}>'

# ==================== Helper Functions ====================
def allowed_file(filename):
    """Check if file extension is allowed"""
    return '.' in filename and \
           filename.rsplit('.', 1)[1].lower() in Config.ALLOWED_EXTENSIONS


def generate_secure_filename(filename):
    """Generate a secure filename with hash"""
    secure_name = secure_filename(filename)
    name_hash = hashlib.sha256(filename.encode('utf-8')).hexdigest()[:16]
    timestamp = datetime.now().strftime("%Y%m%d%H%M%S")
    
    if '.' in secure_name:
        ext = secure_name.rsplit('.', 1)[1]
        return f"{timestamp}_{name_hash}.{ext}"
    return f"{timestamp}_{name_hash}"


def calculate_file_hash(filepath):
    """Calculate SHA-256 hash of file"""
    try:
        sha256_hash = hashlib.sha256()
        with open(filepath, "rb") as f:
            for byte_block in iter(lambda: f.read(4096), b""):
                sha256_hash.update(byte_block)
        return sha256_hash.hexdigest()
    except Exception as e:
        app.logger.error(f"Error calculating file hash: {e}")
        return None


def get_severity_and_recommendation(percentage):
    """Get severity level and recommendation based on rust percentage"""
    if percentage == 0:
        return "minimal", "لا يوجد صدأ. السطح سليم."
    elif 0 < percentage <= 5:
        return "low", "يوجد صدأ خفيف. يُنصح بالتنظيف السطحي والطلاء الواقي."
    elif 5 < percentage <= 20:
        return "moderate", "صدأ متوسط. يتطلب تنظيف عميق (صنفرة) ومعالجة كيميائية قبل الطلاء."
    elif 20 < percentage <= 50:
        return "high", "صدأ عالي. خطر على السلامة الهيكلية. يجب التقييم الفوري من قبل مختص."
    else:
        return "critical", "صدأ حرج. السطح متآكل بشدة. قد يتطلب الاستبدال الفوري للجزء."


def validate_image(file):
    """Validate uploaded image file"""
    if not file:
        return False, "No file provided"
    
    if file.filename == '':
        return False, "No selected file"
    
    if not allowed_file(file.filename):
        return False, "File type not allowed"
    
    # Check file size
    file.seek(0, os.SEEK_END)
    file_size = file.tell()
    file.seek(0)
    
    if file_size > Config.MAX_CONTENT_LENGTH:
        return False, "File size exceeds limit"
    
    if file_size == 0:
        return False, "File is empty"
    
    return True, None


def process_image(image_path, original_filename):
    """Process image and detect rust"""
    try:
        # Read image
        img = cv2.imread(image_path)
        if img is None:
            raise ValueError("Could not read image")
        
        # Get image dimensions
        total_pixels = img.shape[0] * img.shape[1]
        
        # Convert to HSV color space
        hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
        
        # Define rust color range
        lower_rust = np.array([5, 100, 100])
        upper_rust = np.array([25, 255, 255])
        
        # Create mask
        mask = cv2.inRange(hsv, lower_rust, upper_rust)
        
        # Apply morphological operations
        mask = cv2.erode(mask, None, iterations=1)
        mask = cv2.dilate(mask, None, iterations=2)
        
        # Count rust pixels
        rust_pixels = cv2.countNonZero(mask)
        rust_percentage = (rust_pixels / total_pixels) * 100
        
        # Find contours
        contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        rust_areas = len(contours)
        
        # Draw contours on result image
        result_image = img.copy()
        cv2.drawContours(result_image, contours, -1, (0, 0, 255), 2)
        
        # Generate processed filename
        timestamp_str = datetime.now().strftime("%Y%m%d%H%M%S")
        processed_filename = f"processed_{timestamp_str}_{os.path.basename(original_filename)}"
        processed_path = os.path.join(Config.PROCESSED_FOLDER, processed_filename)
        
        # Save processed image
        cv2.imwrite(processed_path, result_image)
        
        # Calculate rust distribution
        h, w = mask.shape
        mid_h, mid_w = h // 2, w // 2
        
        tl_pixels = cv2.countNonZero(mask[0:mid_h, 0:mid_w])
        tr_pixels = cv2.countNonZero(mask[0:mid_h, mid_w:w])
        bl_pixels = cv2.countNonZero(mask[mid_h:h, 0:mid_w])
        br_pixels = cv2.countNonZero(mask[mid_h:h, mid_w:w])
        
        quad_total = mid_h * mid_w
        distribution = {
            "top_left": (tl_pixels / max(1, quad_total)) * 100,
            "top_right": (tr_pixels / max(1, quad_total)) * 100,
            "bottom_left": (bl_pixels / max(1, quad_total)) * 100,
            "bottom_right": (br_pixels / max(1, quad_total)) * 100
        }
        
        # Get severity and recommendation
        severity_class, recommendation = get_severity_and_recommendation(rust_percentage)
        
        return {
            "success": True,
            "original_filename": original_filename,
            "processed_filename": processed_filename,
            "result_image": f"/processed/{processed_filename}",
            "rust_percentage": round(rust_percentage, 2),
            "severity": severity_class,
            "total_pixels": int(total_pixels),
            "rust_pixels": int(rust_pixels),
            "rust_areas_count": rust_areas,
            "recommendation": recommendation,
            "distribution": distribution
        }
    
    except Exception as e:
        app.logger.error(f"Image processing error: {e}")
        raise


# ==================== API Routes ====================
@app.route('/api/health', methods=['GET'])
@limiter.exempt
def health_check():
    """Health check endpoint"""
    try:
        # Test database connection
        db.session.execute(db.text('SELECT 1'))
        db_status = "connected"
    except Exception as e:
        app.logger.error(f"Database health check failed: {e}")
        db_status = "disconnected"
    
    return jsonify({
        "success": True,
        "status": "running",
        "database": db_status,
        "timestamp": datetime.now(timezone.utc).isoformat()
    }), 200


@app.route('/api/analyze', methods=['POST'])
@limiter.limit("10 per minute")
def analyze_endpoint():
    """Analyze image for rust detection"""
    try:
        # Check if file is present
        if 'image' not in request.files:
            return jsonify({
                "success": False,
                "error": "No image file provided"
            }), 400
        
        file = request.files['image']
        
        # Validate file
        is_valid, error_message = validate_image(file)
        if not is_valid:
            return jsonify({
                "success": False,
                "error": error_message
            }), 400
        
        # Generate secure filename
        safe_filename = generate_secure_filename(file.filename)
        upload_path = os.path.join(Config.UPLOAD_FOLDER, safe_filename)
        
        # Save uploaded file
        file.save(upload_path)
        
        # Calculate file hash
        file_hash = calculate_file_hash(upload_path)
        
        # Check for duplicate
        if file_hash:
            existing = Analysis.query.filter_by(
                file_hash=file_hash,
                is_deleted=False
            ).first()
            
            if existing:
                app.logger.info(f"Duplicate image detected: {file_hash}")
                return jsonify({
                    "success": True,
                    "data": existing.to_dict(),
                    "message": "This image was analyzed before"
                }), 200
        
        # Process image
        try:
            result_data = process_image(upload_path, safe_filename)
            
            # Save to database
            new_analysis = Analysis(
                filename=safe_filename,
                processed_filename=result_data['processed_filename'],
                rust_percentage=result_data['rust_percentage'],
                severity=result_data['severity'],
                recommendation=result_data['recommendation'],
                total_pixels=result_data['total_pixels'],
                rust_pixels=result_data['rust_pixels'],
                rust_areas=result_data['rust_areas_count'],
                file_hash=file_hash
            )
            
            db.session.add(new_analysis)
            db.session.commit()
            
            app.logger.info(f"Analysis completed successfully: {safe_filename}")
            
            return jsonify({
                "success": True,
                "data": result_data
            }), 200
        
        except Exception as e:
            db.session.rollback()
            app.logger.error(f"Image processing error: {e}")
            
            # Clean up uploaded file
            if os.path.exists(upload_path):
                os.remove(upload_path)
            
            return jsonify({
                "success": False,
                "error": "Failed to process image"
            }), 500
    
    except Exception as e:
        db.session.rollback()
        app.logger.error(f"Analysis endpoint error: {e}")
        return jsonify({
            "success": False,
            "error": "Internal server error"
        }), 500


@app.route('/api/history', methods=['GET'])
@limiter.limit("30 per minute")
def history_endpoint():
    """Get analysis history"""
    try:
        # Pagination parameters
        page = request.args.get('page', 1, type=int)
        per_page = request.args.get('per_page', 50, type=int)
        
        # Limit per_page to prevent abuse
        per_page = min(per_page, 100)
        
        # Query non-deleted records
        query = Analysis.query.filter_by(is_deleted=False)
        
        # Filter by severity if provided
        severity = request.args.get('severity')
        if severity and severity in ['minimal', 'low', 'moderate', 'high', 'critical']:
            query = query.filter_by(severity=severity)
        
        # Order by timestamp descending
        query = query.order_by(Analysis.timestamp.desc())
        
        # Paginate
        pagination = query.paginate(
            page=page,
            per_page=per_page,
            error_out=False
        )
        
        results = [item.to_dict() for item in pagination.items]
        
        return jsonify({
            "success": True,
            "history": results,
            "data": results,
            "pagination": {
                "page": page,
                "per_page": per_page,
                "total": pagination.total,
                "pages": pagination.pages
            }
        }), 200
    
    except Exception as e:
        app.logger.error(f"History endpoint error: {e}")
        return jsonify({
            "success": False,
            "error": "Failed to fetch history",
            "history": []
        }), 500


@app.route('/api/history/delete/<int:id>', methods=['DELETE'])
@limiter.limit("20 per minute")
def delete_history_item(id):
    """Soft delete analysis item"""
    try:
        item = Analysis.query.get(id)
        
        if not item:
            return jsonify({
                "success": False,
                "error": "Item not found"
            }), 404
        
        if item.is_deleted:
            return jsonify({
                "success": False,
                "error": "Item already deleted"
            }), 400
        
        # Soft delete
        item.is_deleted = True
        db.session.commit()
        
        # Optionally delete files (commented out for safety)
        # try:
        #     upload_path = os.path.join(Config.UPLOAD_FOLDER, item.filename)
        #     processed_path = os.path.join(Config.PROCESSED_FOLDER, item.processed_filename)
        #     
        #     if os.path.exists(upload_path):
        #         os.remove(upload_path)
        #     if os.path.exists(processed_path):
        #         os.remove(processed_path)
        # except OSError as e:
        #     app.logger.warning(f"Error deleting files: {e}")
        
        app.logger.info(f"Analysis item deleted: {id}")
        
        return jsonify({
            "success": True,
            "message": "Item deleted successfully"
        }), 200
    
    except Exception as e:
        db.session.rollback()
        app.logger.error(f"Delete endpoint error: {e}")
        return jsonify({
            "success": False,
            "error": "Failed to delete item"
        }), 500


@app.route('/api/statistics', methods=['GET'])
@limiter.limit("30 per minute")
def statistics_endpoint():
    """Get analysis statistics"""
    try:
        # Get all non-deleted analyses
        analyses = Analysis.query.filter_by(is_deleted=False).all()
        
        if not analyses:
            return jsonify({
                "success": True,
                "statistics": {
                    "total_analyses": 0,
                    "average_rust": 0,
                    "max_rust": 0,
                    "min_rust": 0,
                    "severity_distribution": {}
                }
            }), 200
        
        # Calculate statistics
        rust_percentages = [a.rust_percentage for a in analyses]
        
        severity_counts = {}
        for severity in ['minimal', 'low', 'moderate', 'high', 'critical']:
            severity_counts[severity] = len([a for a in analyses if a.severity == severity])
        
        statistics = {
            "total_analyses": len(analyses),
            "average_rust": round(sum(rust_percentages) / len(rust_percentages), 2),
            "max_rust": round(max(rust_percentages), 2),
            "min_rust": round(min(rust_percentages), 2),
            "severity_distribution": severity_counts
        }
        
        return jsonify({
            "success": True,
            "statistics": statistics
        }), 200
    
    except Exception as e:
        app.logger.error(f"Statistics endpoint error: {e}")
        return jsonify({
            "success": False,
            "error": "Failed to fetch statistics"
        }), 500


# ==================== Static File Serving ====================
@app.route('/')
def index():
    """Serve index.html"""
    return send_from_directory('.', 'index.html')


@app.route('/<path:filename>')
def static_files(filename):
    """Serve static files"""
    # Security: prevent directory traversal
    if '..' in filename or filename.startswith('/'):
        return jsonify({"error": "Invalid path"}), 400
    
    if filename in ['app.js', 'styles.css']:
        return send_from_directory('.', filename)
    
    return send_from_directory('.', filename)


@app.route('/uploads/<filename>')
def uploaded_file(filename):
    """Serve uploaded files"""
    # Security: prevent directory traversal
    if '..' in filename or filename.startswith('/'):
        return jsonify({"error": "Invalid path"}), 400
    
    return send_from_directory(Config.UPLOAD_FOLDER, filename)


@app.route('/processed/<filename>')
def processed_file(filename):
    """Serve processed files"""
    # Security: prevent directory traversal
    if '..' in filename or filename.startswith('/'):
        return jsonify({"error": "Invalid path"}), 400
    
    return send_from_directory(Config.PROCESSED_FOLDER, filename)


# ==================== Error Handlers ====================
@app.errorhandler(404)
def not_found(error):
    """Handle 404 errors"""
    return jsonify({
        "success": False,
        "error": "Resource not found"
    }), 404


@app.errorhandler(500)
def internal_error(error):
    """Handle 500 errors"""
    db.session.rollback()
    app.logger.error(f"Internal server error: {error}")
    return jsonify({
        "success": False,
        "error": "Internal server error"
    }), 500


@app.errorhandler(413)
def too_large(error):
    """Handle file too large errors"""
    return jsonify({
        "success": False,
        "error": "File size exceeds maximum allowed size (16MB)"
    }), 413


@app.errorhandler(429)
def ratelimit_handler(error):
    """Handle rate limit errors"""
    return jsonify({
        "success": False,
        "error": "Rate limit exceeded. Please try again later."
    }), 429


# ==================== Application Initialization ====================
def init_app():
    """Initialize application"""
    with app.app_context():
        try:
            # Create tables
            db.create_all()
            app.logger.info("Database tables created successfully")
        except Exception as e:
            app.logger.error(f"Failed to create database tables: {e}")


# ==================== Main Entry Point ====================
if __name__ == '__main__':
    init_app()
    app.run(
        debug=os.getenv('FLASK_DEBUG', 'False').lower() == 'true',
        host=os.getenv('FLASK_HOST', '0.0.0.0'),
        port=int(os.getenv('FLASK_PORT', 5000))
    )