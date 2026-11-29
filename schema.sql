<?php
/**
 * School Flow - High-Performance MySQL Database Schema
 * Optimized for 1M+ daily visitors with proper indexing and InnoDB engine.
 */

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";

CREATE DATABASE IF NOT EXISTS `schoolflow` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `schoolflow`;

-- --------------------------------------------------------
-- 1. SCHOOLS TABLE
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS `schools` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(150) NOT NULL,
  `code` VARCHAR(50) NOT NULL UNIQUE,
  `motto` VARCHAR(255) DEFAULT 'Excellence and Character',
  `state` VARCHAR(50) NOT NULL,
  `lga` VARCHAR(100) NOT NULL,
  `address` TEXT NOT NULL,
  `school_type` ENUM('COMPREHENSIVE', 'KINDERGARTEN_PRIMARY', 'SECONDARY', 'ISLAMIC_MODEL') DEFAULT 'COMPREHENSIVE',
  `logo_url` LONGTEXT DEFAULT NULL,
  `special_invite_token` VARCHAR(100) NOT NULL UNIQUE,
  `status` ENUM('PENDING', 'APPROVED', 'SUSPENDED') DEFAULT 'APPROVED',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_school_code` (`code`),
  INDEX `idx_invite_token` (`special_invite_token`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- 2. USERS TABLE (Directors, Teachers, Admins, Students)
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS `users` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `school_id` INT UNSIGNED DEFAULT NULL,
  `name` VARCHAR(100) NOT NULL,
  `email` VARCHAR(150) NOT NULL UNIQUE,
  `password_hash` VARCHAR(255) NOT NULL,
  `role` ENUM('SUPER_ADMIN', 'DIRECTOR', 'TEACHER', 'STUDENT', 'PARENT') NOT NULL,
  `phone` VARCHAR(30) DEFAULT NULL,
  `qualification` VARCHAR(100) DEFAULT NULL,
  `status` ENUM('PENDING', 'ACTIVE', 'SUSPENDED') DEFAULT 'ACTIVE',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`school_id`) REFERENCES `schools`(`id`) ON DELETE CASCADE,
  INDEX `idx_user_email` (`email`),
  INDEX `idx_user_role` (`role`),
  INDEX `idx_school_users` (`school_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- 3. STUDENTS TABLE
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS `students` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `school_id` INT UNSIGNED NOT NULL,
  `admission_no` VARCHAR(50) NOT NULL,
  `full_name` VARCHAR(150) NOT NULL,
  `gender` ENUM('Male', 'Female') NOT NULL,
  `class_name` VARCHAR(50) NOT NULL,
  `term` ENUM('First Term', 'Second Term', 'Third Term') DEFAULT 'First Term',
  `session` VARCHAR(20) DEFAULT '2025/2026',
  `parent_phone` VARCHAR(30) DEFAULT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`school_id`) REFERENCES `schools`(`id`) ON DELETE CASCADE,
  UNIQUE KEY `uk_school_admission` (`school_id`, `admission_no`),
  INDEX `idx_class_search` (`school_id`, `class_name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- 4. SCORES / CA & EXAM TABLE (20% 1st CA, 20% 2nd CA, 60% Exam)
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS `scores` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `student_id` INT UNSIGNED NOT NULL,
  `subject` VARCHAR(100) NOT NULL,
  `ca1` DECIMAL(5,2) DEFAULT 0.00,
  `ca2` DECIMAL(5,2) DEFAULT 0.00,
  `exam` DECIMAL(5,2) DEFAULT 0.00,
  `total` DECIMAL(5,2) GENERATED ALWAYS AS (`ca1` + `ca2` + `exam`) STORED,
  `term` VARCHAR(30) NOT NULL,
  `session` VARCHAR(20) NOT NULL,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (`student_id`) REFERENCES `students`(`id`) ON DELETE CASCADE,
  INDEX `idx_student_scores` (`student_id`),
  INDEX `idx_subject_rank` (`subject`, `total`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

COMMIT;
