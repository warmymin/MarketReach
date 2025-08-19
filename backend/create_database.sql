-- PostgreSQL 데이터베이스 생성 스크립트
-- DBeaver에서 실행하거나 psql에서 실행

-- 1. 데이터베이스 생성 (이미 pg_sample이 존재하므로 생략)
-- CREATE DATABASE pg_sample;

-- 2. 데이터베이스 연결 (pg_sample 사용)
\c pg_sample;

-- 3. UUID 확장 활성화 (PostgreSQL에서 UUID 사용을 위해)
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 4. 테이블 생성 (Spring Boot JPA가 자동으로 생성하지만, 수동으로도 가능)

-- 회사 테이블
CREATE TABLE IF NOT EXISTS companies (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    industry VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 고객 테이블
CREATE TABLE IF NOT EXISTS customers (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    phone VARCHAR(20) NOT NULL,
    lat DOUBLE PRECISION NOT NULL,
    lng DOUBLE PRECISION NOT NULL,
    dong_code VARCHAR(20),
    company_id UUID REFERENCES companies(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 캠페인 테이블
CREATE TABLE IF NOT EXISTS campaigns (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    lat DOUBLE PRECISION NOT NULL,
    lng DOUBLE PRECISION NOT NULL,
    radius INTEGER NOT NULL,
    scheduled_at TIMESTAMP NOT NULL,
    company_id UUID REFERENCES companies(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 타겟팅 테이블
CREATE TABLE IF NOT EXISTS targetings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    campaign_id UUID REFERENCES campaigns(id),
    customer_id UUID REFERENCES customers(id),
    is_confirmed BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 배송 테이블
CREATE TABLE IF NOT EXISTS deliveries (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    targeting_id UUID REFERENCES targetings(id),
    status VARCHAR(20) DEFAULT 'pending',
    error_code VARCHAR(100),
    delivered_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- QR 이벤트 테이블
CREATE TABLE IF NOT EXISTS qr_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    delivery_id UUID REFERENCES deliveries(id),
    event_type VARCHAR(50) NOT NULL,
    customer_id UUID REFERENCES customers(id),
    campaign_id UUID REFERENCES campaigns(id),
    event_data TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 5. 인덱스 생성 (성능 향상을 위해)
CREATE INDEX IF NOT EXISTS idx_customers_company_id ON customers(company_id);
CREATE INDEX IF NOT EXISTS idx_customers_location ON customers(lat, lng);
CREATE INDEX IF NOT EXISTS idx_campaigns_company_id ON campaigns(company_id);
CREATE INDEX IF NOT EXISTS idx_campaigns_scheduled_at ON campaigns(scheduled_at);
CREATE INDEX IF NOT EXISTS idx_targetings_campaign_id ON targetings(campaign_id);
CREATE INDEX IF NOT EXISTS idx_targetings_customer_id ON targetings(customer_id);
CREATE INDEX IF NOT EXISTS idx_deliveries_targeting_id ON deliveries(targeting_id);
CREATE INDEX IF NOT EXISTS idx_deliveries_status ON deliveries(status);

-- 6. 샘플 데이터 삽입 (선택사항)
INSERT INTO companies (name, industry) VALUES 
('테스트 회사 1', 'IT'),
('테스트 회사 2', '마케팅'),
('테스트 회사 3', '서비스');

-- 7. 권한 설정 (필요한 경우)
-- GRANT ALL PRIVILEGES ON DATABASE marketreach TO postgres;
-- GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO postgres;
-- GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO postgres;
