-- Initialize database with default admin user
-- This file is used by Docker to seed the database

-- Create the database if it doesn't exist (handled by Docker)
-- CREATE DATABASE chatbot_db;

-- Create extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Insert default admin user (password: admin123)
-- Note: In production, this should be changed immediately
INSERT INTO users (id, email, password, name, role, status, created_at, updated_at) 
VALUES (
  uuid_generate_v4(),
  'admin@chatbot.com',
  '$2a$10$K7L1OJ45/4Y2nIvL1pm7QOOJm3.rJvg8T8s8QY8Vx4u6L0H1j2HxO', -- admin123
  'System Administrator',
  'admin',
  'offline',
  NOW(),
  NOW()
) ON CONFLICT (email) DO NOTHING;

-- Insert sample attendant user (password: attendant123)
INSERT INTO users (id, email, password, name, role, status, max_concurrent_chats, skills, created_at, updated_at) 
VALUES (
  uuid_generate_v4(),
  'attendant@chatbot.com',
  '$2a$10$rYXTF8Z0h7KjVYJz1X2XdOlKcQ4.FYa2m2W1Hn4kO9p8qL3M7sN6P', -- attendant123
  'Support Agent',
  'attendant',
  'offline',
  5,
  ARRAY['general', 'technical'],
  NOW(),
  NOW()
) ON CONFLICT (email) DO NOTHING;

-- Insert sample quick responses
INSERT INTO quick_responses (id, title, content, category, is_global, created_at, updated_at)
VALUES 
  (uuid_generate_v4(), 'Welcome Message', 'Hello! Thank you for contacting us. How can I help you today?', 'greeting', true, NOW(), NOW()),
  (uuid_generate_v4(), 'Please Wait', 'Thank you for your patience. I''m looking into this for you right now.', 'general', true, NOW(), NOW()),
  (uuid_generate_v4(), 'Closing Message', 'Thank you for contacting us. Is there anything else I can help you with today?', 'closing', true, NOW(), NOW())
ON CONFLICT DO NOTHING;