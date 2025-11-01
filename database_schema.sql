-- ==========================================
-- Rust Detection System - Database Setup
-- ==========================================

-- 1. إنشاء قاعدة البيانات
CREATE DATABASE IF NOT EXISTS rust_project
CHARACTER SET utf8mb4
COLLATE utf8mb4_unicode_ci;

USE rust_project;

-- 2. جدول التحليلات الرئيسي
CREATE TABLE IF NOT EXISTS analysis (
    id INT AUTO_INCREMENT PRIMARY KEY,
    filename VARCHAR(255) NOT NULL,
    processed_filename VARCHAR(255) NOT NULL,
    rust_percentage DECIMAL(5, 2) NOT NULL,
    severity ENUM('minimal', 'low', 'moderate', 'high', 'critical') NOT NULL,
    recommendation TEXT NOT NULL,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    total_pixels INT NOT NULL,
    rust_pixels INT NOT NULL,
    rust_areas INT NOT NULL,
    
    -- إضافة indexes لتحسين الأداء
    INDEX idx_timestamp (timestamp),
    INDEX idx_severity (severity),
    INDEX idx_rust_percentage (rust_percentage)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. جدول المعدات (Equipment)
CREATE TABLE IF NOT EXISTS equipment (
    id INT AUTO_INCREMENT PRIMARY KEY,
    equipment_id VARCHAR(50) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    location VARCHAR(255) NOT NULL,
    status ENUM('good', 'warning', 'critical') DEFAULT 'good',
    last_check DATETIME DEFAULT CURRENT_TIMESTAMP,
    rust_level DECIMAL(5, 2) DEFAULT 0.00,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    INDEX idx_equipment_id (equipment_id),
    INDEX idx_status (status),
    INDEX idx_last_check (last_check)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. جدول سجل التحليلات للمعدات (Equipment Analysis History)
CREATE TABLE IF NOT EXISTS equipment_analysis_history (
    id INT AUTO_INCREMENT PRIMARY KEY,
    equipment_id INT NOT NULL,
    analysis_id INT NOT NULL,
    notes TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    
    FOREIGN KEY (equipment_id) REFERENCES equipment(id) ON DELETE CASCADE,
    FOREIGN KEY (analysis_id) REFERENCES analysis(id) ON DELETE CASCADE,
    
    INDEX idx_equipment_id (equipment_id),
    INDEX idx_analysis_id (analysis_id),
    INDEX idx_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. جدول التقارير المُنشأة (Generated Reports)
CREATE TABLE IF NOT EXISTS reports (
    id INT AUTO_INCREMENT PRIMARY KEY,
    report_name VARCHAR(255) NOT NULL,
    report_type ENUM('pdf', 'excel', 'summary') NOT NULL,
    file_path VARCHAR(500),
    generated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    generated_by VARCHAR(100),
    
    INDEX idx_report_type (report_type),
    INDEX idx_generated_at (generated_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. جدول الإشعارات (Notifications)
CREATE TABLE IF NOT EXISTS notifications (
    id INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    type ENUM('info', 'success', 'warning', 'error') DEFAULT 'info',
    is_read BOOLEAN DEFAULT FALSE,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    
    INDEX idx_is_read (is_read),
    INDEX idx_created_at (created_at),
    INDEX idx_type (type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. جدول المستخدمين (Users) - اختياري للنسخ المتقدمة
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(255),
    role ENUM('admin', 'user', 'viewer') DEFAULT 'user',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    last_login DATETIME,
    is_active BOOLEAN DEFAULT TRUE,
    
    INDEX idx_username (username),
    INDEX idx_email (email),
    INDEX idx_role (role)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. جدول سجل النشاطات (Activity Logs)
CREATE TABLE IF NOT EXISTS activity_logs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT,
    action VARCHAR(100) NOT NULL,
    description TEXT,
    ip_address VARCHAR(45),
    user_agent VARCHAR(500),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
    
    INDEX idx_user_id (user_id),
    INDEX idx_action (action),
    INDEX idx_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ==========================================
-- إدراج بيانات تجريبية (Sample Data)
-- ==========================================

-- بيانات المعدات التجريبية
INSERT INTO equipment (equipment_id, name, location, status, rust_level) VALUES
('EQ-001', 'Bridge Support Beam A1', 'North Bridge Section', 'good', 12.00),
('EQ-002', 'Pipeline Section B3', 'Industrial Zone', 'warning', 35.00),
('EQ-003', 'Storage Tank C5', 'Warehouse District', 'good', 8.00),
('EQ-004', 'Conveyor Belt D2', 'Production Floor', 'critical', 55.00);

-- إشعارات تجريبية
INSERT INTO notifications (title, message, type) VALUES
('Welcome!', 'Welcome to Rust Detection System. Start analyzing your images now.', 'success'),
('System Update', 'System has been updated to version 2.0', 'info'),
('High Rust Level Alert', 'Equipment EQ-004 shows critical rust level', 'warning');

-- ==========================================
-- Views (عروض مفيدة)
-- ==========================================

-- 1. عرض إحصائيات التحليلات
CREATE OR REPLACE VIEW analysis_statistics AS
SELECT 
    COUNT(*) as total_analyses,
    AVG(rust_percentage) as avg_rust_percentage,
    MAX(rust_percentage) as max_rust_percentage,
    MIN(rust_percentage) as min_rust_percentage,
    COUNT(CASE WHEN severity = 'minimal' THEN 1 END) as minimal_count,
    COUNT(CASE WHEN severity = 'low' THEN 1 END) as low_count,
    COUNT(CASE WHEN severity = 'moderate' THEN 1 END) as moderate_count,
    COUNT(CASE WHEN severity = 'high' THEN 1 END) as high_count,
    COUNT(CASE WHEN severity = 'critical' THEN 1 END) as critical_count
FROM analysis;

-- 2. عرض آخر التحليلات
CREATE OR REPLACE VIEW recent_analyses AS
SELECT 
    id,
    filename,
    rust_percentage,
    severity,
    timestamp,
    DATE_FORMAT(timestamp, '%Y-%m-%d') as analysis_date,
    TIME_FORMAT(timestamp, '%H:%i:%s') as analysis_time
FROM analysis
ORDER BY timestamp DESC
LIMIT 10;

-- 3. عرض حالة المعدات
CREATE OR REPLACE VIEW equipment_status_summary AS
SELECT 
    e.equipment_id,
    e.name,
    e.location,
    e.status,
    e.rust_level,
    e.last_check,
    COUNT(eah.id) as total_checks,
    MAX(a.rust_percentage) as highest_rust_recorded
FROM equipment e
LEFT JOIN equipment_analysis_history eah ON e.id = eah.equipment_id
LEFT JOIN analysis a ON eah.analysis_id = a.id
GROUP BY e.id;

-- ==========================================
-- Stored Procedures (إجراءات مخزنة)
-- ==========================================

-- 1. إجراء لحذف التحليلات القديمة (أكثر من 6 أشهر)
DELIMITER //

CREATE PROCEDURE cleanup_old_analyses(IN months_old INT)
BEGIN
    DELETE FROM analysis 
    WHERE timestamp < DATE_SUB(NOW(), INTERVAL months_old MONTH);
    
    SELECT CONCAT('Deleted analyses older than ', months_old, ' months') as result;
END //

-- 2. إجراء للحصول على تقرير شامل
CREATE PROCEDURE get_analysis_report(
    IN start_date DATE,
    IN end_date DATE
)
BEGIN
    SELECT 
        DATE(timestamp) as analysis_date,
        COUNT(*) as daily_count,
        AVG(rust_percentage) as avg_rust,
        MAX(rust_percentage) as max_rust,
        MIN(rust_percentage) as min_rust
    FROM analysis
    WHERE DATE(timestamp) BETWEEN start_date AND end_date
    GROUP BY DATE(timestamp)
    ORDER BY analysis_date DESC;
END //

-- 3. إجراء لتحديث حالة المعدات
CREATE PROCEDURE update_equipment_status(
    IN equip_id VARCHAR(50),
    IN new_rust_level DECIMAL(5,2)
)
BEGIN
    DECLARE new_status VARCHAR(20);
    
    -- تحديد الحالة بناءً على مستوى الصدأ
    IF new_rust_level < 15 THEN
        SET new_status = 'good';
    ELSEIF new_rust_level < 40 THEN
        SET new_status = 'warning';
    ELSE
        SET new_status = 'critical';
    END IF;
    
    -- تحديث المعدات
    UPDATE equipment 
    SET rust_level = new_rust_level,
        status = new_status,
        last_check = NOW()
    WHERE equipment_id = equip_id;
    
    SELECT CONCAT('Equipment ', equip_id, ' updated to status: ', new_status) as result;
END //

DELIMITER ;

-- ==========================================
-- Triggers (محفزات)
-- ==========================================

-- 1. محفز لإنشاء إشعار عند اكتشاف صدأ حرج
DELIMITER //

CREATE TRIGGER notify_critical_rust
AFTER INSERT ON analysis
FOR EACH ROW
BEGIN
    IF NEW.severity = 'critical' THEN
        INSERT INTO notifications (title, message, type)
        VALUES (
            'Critical Rust Detected',
            CONCAT('Analysis ID: ', NEW.id, ' shows critical rust level of ', NEW.rust_percentage, '%'),
            'error'
        );
    END IF;
END //

-- 2. محفز لتحديث آخر فحص للمعدات
CREATE TRIGGER update_equipment_last_check
AFTER INSERT ON equipment_analysis_history
FOR EACH ROW
BEGIN
    UPDATE equipment
    SET last_check = NOW()
    WHERE id = NEW.equipment_id;
END //

DELIMITER ;

-- ==========================================
-- Indexes إضافية لتحسين الأداء
-- ==========================================

-- Composite indexes للاستعلامات المعقدة
CREATE INDEX idx_analysis_severity_timestamp ON analysis(severity, timestamp);
CREATE INDEX idx_equipment_status_rust ON equipment(status, rust_level);

-- Full-text search index للبحث في التوصيات
ALTER TABLE analysis ADD FULLTEXT INDEX idx_recommendation_fulltext (recommendation);

-- ==========================================
-- إعدادات الأمان والصيانة
-- ==========================================

-- 1. إنشاء مستخدم للتطبيق (استخدم كلمة مرور قوية)
-- CREATE USER 'rust_app'@'localhost' IDENTIFIED BY 'strong_password_here';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON rust_project.* TO 'rust_app'@'localhost';
-- FLUSH PRIVILEGES;

-- 2. جدولة نسخ احتياطي تلقائي (يُنفذ من cron job)
-- mysqldump -u root -p rust_project > backup_$(date +%Y%m%d).sql

-- ==========================================
-- استعلامات مفيدة للصيانة
-- ==========================================

-- 1. الحصول على حجم قاعدة البيانات
-- SELECT 
--     table_schema as 'Database',
--     ROUND(SUM(data_length + index_length) / 1024 / 1024, 2) as 'Size (MB)'
-- FROM information_schema.tables 
-- WHERE table_schema = 'rust_project'
-- GROUP BY table_schema;

-- 2. تحسين الجداول
-- OPTIMIZE TABLE analysis, equipment, notifications;

-- 3. فحص سلامة الجداول
-- CHECK TABLE analysis, equipment, notifications;

-- ==========================================
-- انتهى إعداد قاعدة البيانات
-- ==========================================

SELECT 'Database setup completed successfully!' as Status;