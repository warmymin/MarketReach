/**
 * 지리적 계산을 위한 유틸리티 함수들
 */

// Haversine 공식을 사용한 두 지점 간의 거리 계산 (미터 단위)
function calculateDistance(lat1, lng1, lat2, lng2) {
  const R = 6371000; // 지구 반지름 (미터)
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) *
            Math.sin(dLng / 2) * Math.sin(dLng / 2);
  
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distance = R * c;
  
  return distance;
}

// 도를 라디안으로 변환
function toRadians(degrees) {
  return degrees * (Math.PI / 180);
}

// 반경 내 고객 필터링을 위한 SQL 쿼리 생성
function getCustomersWithinRadiusSQL(campaignLat, campaignLng, radius) {
  return `
    SELECT 
      c.*,
      (
        6371000 * acos(
          cos(radians($1)) * cos(radians(c.lat)) * 
          cos(radians(c.lng) - radians($2)) + 
          sin(radians($1)) * sin(radians(c.lat))
        )
      ) AS distance
    FROM customers c
    WHERE (
      6371000 * acos(
        cos(radians($1)) * cos(radians(c.lat)) * 
        cos(radians(c.lng) - radians($2)) + 
        sin(radians($1)) * sin(radians(c.lat))
      )
    ) <= $3
    ORDER BY distance ASC
  `;
}

// PostGIS를 사용한 반경 내 고객 필터링 (선택사항)
function getCustomersWithinRadiusPostGISSQL(campaignLat, campaignLng, radius) {
  return `
    SELECT 
      c.*,
      ST_Distance(
        ST_MakePoint(c.lng, c.lat)::geography,
        ST_MakePoint($2, $1)::geography
      ) AS distance
    FROM customers c
    WHERE ST_DWithin(
      ST_MakePoint(c.lng, c.lat)::geography,
      ST_MakePoint($2, $1)::geography,
      $3
    )
    ORDER BY distance ASC
  `;
}

module.exports = {
  calculateDistance,
  toRadians,
  getCustomersWithinRadiusSQL,
  getCustomersWithinRadiusPostGISSQL
};
