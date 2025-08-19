package com.example.demo.controller;

import com.kt.backendapp.entity.Campaign;
import com.kt.backendapp.entity.Company;
import com.kt.backendapp.entity.Targeting;
import com.kt.backendapp.entity.Customer;
import com.kt.backendapp.entity.Delivery;
import com.kt.backendapp.service.CampaignService;
import com.kt.backendapp.service.CompanyService;
import com.kt.backendapp.service.TargetingService;
import com.kt.backendapp.service.CustomerService;
import com.kt.backendapp.service.DeliveryService;
import com.kt.backendapp.repository.CustomerRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.List;
import java.util.ArrayList;

@RestController
@RequestMapping("/api/test")
@CrossOrigin(origins = "*")
public class TestController {

    @Autowired
    private CampaignService campaignService;
    
    @Autowired
    private CompanyService companyService;
    
    @Autowired
    private TargetingService targetingService;
    
    @Autowired
    private CustomerService customerService;
    
    @Autowired
    private DeliveryService deliveryService;
    
    @Autowired
    private CustomerRepository customerRepository;

    @PostMapping("/echo")
    public Map<String, Object> echo(@RequestBody Map<String, Object> data) {
        Map<String, Object> response = new HashMap<>();
        response.put("success", true);
        response.put("message", "JSON 데이터가 성공적으로 수신되었습니다.");
        response.put("received", data);
        return response;
    }

    @PostMapping("/simple")
    public Map<String, Object> simple(@RequestBody String data) {
        Map<String, Object> response = new HashMap<>();
        response.put("success", true);
        response.put("message", "문자열 데이터가 성공적으로 수신되었습니다.");
        response.put("received", data);
        return response;
    }

    @GetMapping("/health")
    public Map<String, Object> health() {
        Map<String, Object> response = new HashMap<>();
        response.put("success", true);
        response.put("message", "테스트 컨트롤러가 정상 작동합니다.");
        return response;
    }

    /**
     * 간단한 캠페인 생성 테스트
     */
    @PostMapping("/create-campaign")
    public Map<String, Object> createSimpleCampaign(@RequestBody Map<String, Object> data) {
        Map<String, Object> response = new HashMap<>();
        response.put("success", true);
        response.put("message", "캠페인 생성 요청이 성공적으로 수신되었습니다.");
        response.put("received", data);
        return response;
    }

    /**
     * 실제 캠페인 생성 테스트
     */
    @PostMapping("/create-real-campaign")
    public Map<String, Object> createRealCampaign(@RequestBody Map<String, Object> data) {
        try {
            // Campaign 엔티티 생성
            Campaign campaign = new Campaign();
            campaign.setName((String) data.get("name"));
            campaign.setMessage((String) data.get("message"));
            campaign.setLat(((Number) data.get("lat")).doubleValue());
            campaign.setLng(((Number) data.get("lng")).doubleValue());
            campaign.setRadius(((Number) data.get("radius")).intValue());
            
            // scheduled_at 파싱
            if (data.get("scheduled_at") != null) {
                String scheduledAtStr = (String) data.get("scheduled_at");
                LocalDateTime scheduledAt = LocalDateTime.parse(scheduledAtStr.replace("Z", ""));
                campaign.setScheduledAt(scheduledAt);
            }
            
            // company_id 설정 및 Company 객체 연결
            if (data.get("company_id") != null) {
                UUID companyId = UUID.fromString((String) data.get("company_id"));
                Optional<Company> company = companyService.getCompanyById(companyId);
                if (company.isPresent()) {
                    campaign.setCompany(company.get());
                } else {
                    Map<String, Object> response = new HashMap<>();
                    response.put("success", false);
                    response.put("message", "회사를 찾을 수 없습니다.");
                    return response;
                }
            }
            
            // 데이터베이스에 저장
            Campaign savedCampaign = campaignService.createCampaign(campaign);
            
            Map<String, Object> response = new HashMap<>();
            response.put("success", true);
            response.put("message", "캠페인이 성공적으로 생성되었습니다.");
            response.put("campaign", savedCampaign);
            return response;
            
        } catch (Exception e) {
            Map<String, Object> response = new HashMap<>();
            response.put("success", false);
            response.put("message", "캠페인 생성 중 오류가 발생했습니다: " + e.getMessage());
            return response;
        }
    }

    /**
     * 간단한 타겟팅 생성 테스트
     */
    @PostMapping("/create-targeting")
    public Map<String, Object> createSimpleTargeting(@RequestBody Map<String, Object> data) {
        try {
            String campaignIdStr = (String) data.get("campaign_id");
            String customerIdStr = (String) data.get("customer_id");
            
            if (campaignIdStr == null || customerIdStr == null) {
                Map<String, Object> response = new HashMap<>();
                response.put("success", false);
                response.put("message", "campaign_id와 customer_id가 필요합니다.");
                return response;
            }
            
            UUID campaignId = UUID.fromString(campaignIdStr);
            UUID customerId = UUID.fromString(customerIdStr);
            
            // Campaign과 Customer 조회
            Optional<Campaign> campaign = campaignService.getCampaignById(campaignId);
            Optional<Customer> customer = customerService.getCustomerById(customerId);
            
            if (!campaign.isPresent() || !customer.isPresent()) {
                Map<String, Object> response = new HashMap<>();
                response.put("success", false);
                response.put("message", "캠페인 또는 고객을 찾을 수 없습니다.");
                return response;
            }
            
            // Targeting 생성
            Targeting targeting = new Targeting();
            targeting.setCampaign(campaign.get());
            targeting.setCustomer(customer.get());
            targeting.setIsConfirmed(false);
            
            Targeting savedTargeting = targetingService.createTargeting(targeting);
            
            Map<String, Object> response = new HashMap<>();
            response.put("success", true);
            response.put("message", "타겟팅이 성공적으로 생성되었습니다.");
            response.put("targeting", savedTargeting);
            return response;
            
        } catch (Exception e) {
            Map<String, Object> response = new HashMap<>();
            response.put("success", false);
            response.put("message", "타겟팅 생성 중 오류가 발생했습니다: " + e.getMessage());
            return response;
        }
    }

    /**
     * 간단한 회사 생성 테스트
     */
    @PostMapping("/create-company")
    public Map<String, Object> createSimpleCompany(@RequestBody Map<String, Object> data) {
        try {
            String name = (String) data.get("name");
            String industry = (String) data.get("industry");
            
            if (name == null || industry == null) {
                Map<String, Object> response = new HashMap<>();
                response.put("success", false);
                response.put("message", "name과 industry가 필요합니다.");
                return response;
            }
            
            Company company = new Company();
            company.setName(name);
            company.setIndustry(industry);
            
            Company savedCompany = companyService.createCompany(company);
            
            Map<String, Object> response = new HashMap<>();
            response.put("success", true);
            response.put("message", "회사가 성공적으로 생성되었습니다.");
            response.put("company", savedCompany);
            return response;
            
        } catch (Exception e) {
            Map<String, Object> response = new HashMap<>();
            response.put("success", false);
            response.put("message", "회사 생성 중 오류가 발생했습니다: " + e.getMessage());
            return response;
        }
    }

    /**
     * 강남역 근처 고객 추가 테스트
     */
    @PostMapping("/add-gangnam-customer")
    public Map<String, Object> addGangnamCustomer(@RequestBody Map<String, Object> data) {
        try {
            String companyIdStr = (String) data.get("company_id");
            
            if (companyIdStr == null) {
                Map<String, Object> response = new HashMap<>();
                response.put("success", false);
                response.put("message", "company_id가 필요합니다.");
                return response;
            }
            
            UUID companyId = UUID.fromString(companyIdStr);
            
            // Company 조회
            Optional<Company> company = companyService.getCompanyById(companyId);
            if (!company.isPresent()) {
                Map<String, Object> response = new HashMap<>();
                response.put("success", false);
                response.put("message", "회사를 찾을 수 없습니다.");
                return response;
            }
            
            // 강남역 근처 고객 생성
            Customer customer = new Customer();
            customer.setName("강남역 고객");
            customer.setPhone("010-1234-5678");
            customer.setLat(37.498); // 강남역 위도
            customer.setLng(127.027); // 강남역 경도
            customer.setDongCode("1168051000"); // 강남구 강남대로
            customer.setCompany(company.get());
            
            Customer savedCustomer = customerService.createCustomer(customer);
            
            Map<String, Object> response = new HashMap<>();
            response.put("success", true);
            response.put("message", "강남역 근처 고객이 성공적으로 생성되었습니다.");
            response.put("customer", savedCustomer);
            return response;
            
        } catch (Exception e) {
            Map<String, Object> response = new HashMap<>();
            response.put("success", false);
            response.put("message", "고객 생성 중 오류가 발생했습니다: " + e.getMessage());
            return response;
        }
    }

    /**
     * 간단한 타겟팅 생성 (캠페인 반경 내 고객 자동 찾기)
     */
    @PostMapping("/create-targeting-simple")
    public Map<String, Object> createTargetingSimple(@RequestBody Map<String, Object> data) {
        try {
            String campaignIdStr = (String) data.get("campaign_id");
            
            if (campaignIdStr == null) {
                Map<String, Object> response = new HashMap<>();
                response.put("success", false);
                response.put("message", "campaign_id가 필요합니다.");
                return response;
            }
            
            UUID campaignId = UUID.fromString(campaignIdStr);
            
            // Campaign 조회
            Optional<Campaign> campaign = campaignService.getCampaignById(campaignId);
            if (!campaign.isPresent()) {
                Map<String, Object> response = new HashMap<>();
                response.put("success", false);
                response.put("message", "캠페인을 찾을 수 없습니다.");
                return response;
            }
            
            Campaign c = campaign.get();
            
            // 회사 ID 가져오기 (Company 객체에서 가져오기)
            if (c.getCompany() == null) {
                Map<String, Object> response = new HashMap<>();
                response.put("success", false);
                response.put("message", "캠페인의 회사 정보가 없습니다.");
                return response;
            }
            UUID companyId = c.getCompany().getId();
            
            // 반경 내 고객 찾기
            List<Object[]> customersInRadius = customerRepository.findCustomersWithinRadius(
                c.getLat(), c.getLng(), c.getRadius(), companyId
            );
            
            List<Targeting> targetings = new ArrayList<>();
            for (Object[] result : customersInRadius) {
                UUID customerId = (UUID) result[0];
                Optional<Customer> customer = customerService.getCustomerById(customerId);
                
                if (customer.isPresent()) {
                    Targeting targeting = new Targeting();
                    targeting.setCampaign(c);
                    targeting.setCustomer(customer.get());
                    targeting.setIsConfirmed(false);
                    targetings.add(targetingService.createTargeting(targeting));
                }
            }
            
            Map<String, Object> response = new HashMap<>();
            response.put("success", true);
            response.put("message", "타겟팅이 성공적으로 생성되었습니다.");
            response.put("targetings", targetings);
            response.put("totalTargetings", targetings.size());
            return response;
            
        } catch (Exception e) {
            Map<String, Object> response = new HashMap<>();
            response.put("success", false);
            response.put("message", "타겟팅 생성 중 오류가 발생했습니다: " + e.getMessage());
            return response;
        }
    }

    /**
     * 배송 시뮬레이션 테스트
     */
    @PostMapping("/simulate-delivery")
    public Map<String, Object> simulateDelivery(@RequestBody Map<String, Object> data) {
        try {
            String targetingIdStr = (String) data.get("targeting_id");
            
            if (targetingIdStr == null) {
                Map<String, Object> response = new HashMap<>();
                response.put("success", false);
                response.put("message", "targeting_id가 필요합니다.");
                return response;
            }
            
            UUID targetingId = UUID.fromString(targetingIdStr);
            
            // Spring의 의존성 주입된 DeliveryService 사용
            Delivery delivery = deliveryService.simulateMessageDelivery(targetingId);
            
            if (delivery != null) {
                Map<String, Object> response = new HashMap<>();
                response.put("success", true);
                response.put("message", "배송 시뮬레이션이 완료되었습니다.");
                response.put("delivery", delivery);
                return response;
            } else {
                Map<String, Object> response = new HashMap<>();
                response.put("success", false);
                response.put("message", "타겟팅을 찾을 수 없습니다.");
                return response;
            }
            
        } catch (Exception e) {
            Map<String, Object> response = new HashMap<>();
            response.put("success", false);
            response.put("message", "배송 시뮬레이션 중 오류가 발생했습니다: " + e.getMessage());
            return response;
        }
    }

    /**
     * 모든 고객의 회사 ID 업데이트
     */
    @PostMapping("/update-customers-company")
    public Map<String, Object> updateCustomersCompany(@RequestBody Map<String, Object> data) {
        try {
            String companyIdStr = (String) data.get("companyId");
            
            if (companyIdStr == null) {
                Map<String, Object> response = new HashMap<>();
                response.put("success", false);
                response.put("message", "companyId가 필요합니다.");
                return response;
            }
            
            UUID companyId = UUID.fromString(companyIdStr);
            
            // Company 조회
            Optional<Company> company = companyService.getCompanyById(companyId);
            if (!company.isPresent()) {
                Map<String, Object> response = new HashMap<>();
                response.put("success", false);
                response.put("message", "회사를 찾을 수 없습니다.");
                return response;
            }
            
            // 모든 고객 조회
            List<Customer> customers = customerService.getAllCustomers();
            int updatedCount = 0;
            
            for (Customer customer : customers) {
                customer.setCompany(company.get());
                customerService.updateCustomer(customer);
                updatedCount++;
            }
            
            Map<String, Object> response = new HashMap<>();
            response.put("success", true);
            response.put("message", updatedCount + "명의 고객 회사 정보가 업데이트되었습니다.");
            response.put("updatedCount", updatedCount);
            return response;
            
        } catch (Exception e) {
            Map<String, Object> response = new HashMap<>();
            response.put("success", false);
            response.put("message", "고객 회사 정보 업데이트 중 오류가 발생했습니다: " + e.getMessage());
            return response;
        }
    }
}
