/**
 * DPU Account (pokemongodpu.com) — ค่าสาธารณะสำหรับเชื่อม Supabase
 * anon key เป็นค่าสาธารณะโดยออกแบบ (อยู่ใน bundle ของเว็บหลักอยู่แล้ว)
 * สิทธิ์จริงคุมด้วย RLS: แต่ละบัญชีอ่าน/เขียนได้เฉพาะแถวของตัวเอง
 */
const CA_DPU_CONFIG = {
    supabaseUrl: 'https://zohxfqzxvusonffafova.supabase.co',
    supabaseAnonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InpvaHhmcXp4dnVzb25mZmFmb3ZhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzY5NjI1NjEsImV4cCI6MjA5MjUzODU2MX0.bW6eSh7ilTSNx7aYQ-FIxydFlIRtKCNaufpshNeY4Cw',
    // หน้าล็อกอินของเว็บหลัก — ต้องเพิ่ม URL ของ tool ใน WAYSPOT_RETURN_URLS
    // (pogodpu-web: src/utils/wayspotLogin.ts) ก่อน ไม่งั้นจะขึ้น "ลิงก์ไม่ถูกต้อง"
    origin: 'https://pokemongodpu.com',
};
