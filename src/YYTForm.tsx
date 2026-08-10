import { useEffect, useMemo, useState } from "react";
import { deleteHandoverPhoto, getForms, saveFormRecord, uploadHandoverPhoto } from "./firebase";

type TemplateId = "payment" | "advance" | "petty" | "clearance" | "hr015" | "hr016" | "handover";
type LineItem = { detail: string; amount: string };
type Signature = { name: string; date: string; image: string };
type HandoverPhoto = { key: string; url: string; caption: string };
type TravelApprovalRow = { travelDate: string; destination: string; inspect: boolean; load: boolean; other: string };
type TravelSegment = { from: string; departDate: string; departTime: string; returnDate: string; returnTime: string; totalDays: string; totalHours: string };
type PaperSize = "a5" | "a4" | "a4-portrait";
type FormState = {
  id?: string;
  template: TemplateId;
  documentNo: string;
  date: string;
  requester: string;
  department: string;
  project: string;
  requiredDate: string;
  paymentMethod: "cash" | "cheque" | "transfer" | "";
  accountName: string;
  accountType: string;
  bank: string;
  branch: string;
  accountNo: string;
  items: LineItem[];
  advanceAmount: string;
  expenseAmount: string;
  settlementType: "pay_more" | "refund" | "";
  settlementAmount: string;
  note: string;
  signatures: Signature[];
  companion: string;
  approvedBy: string;
  purposeType: "meeting" | "rubber" | "other" | "";
  purposeDetail: string;
  location: string;
  travelRows: TravelApprovalRow[];
  vehicleType: "personal" | "company" | "";
  vehicleReg: string;
  approvalStatus: "approved" | "rejected" | "other" | "";
  approvalOther: string;
  journeys: TravelSegment[];
  attachmentCount: string;
  totalWords: string;
  writingAt: string;
  subject: string;
  recipient: string;
  clientCompany: string;
  contractorCompany: string;
  workDescription: string;
  workStartDate: string;
  workEndDate: string;
  closingText: string;
  handoverPhotos: HandoverPhoto[];
};

type SavedRecord = {
  id: string;
  documentNo: string;
  template: TemplateId;
  requester: string;
  department: string;
  total: number;
  formDate: string;
  payload: FormState;
};

const templates: Record<TemplateId, { title: string; description: string; icon: string }> = {
  payment: { title: "ใบขออนุมัติจ่าย", description: "ขออนุมัติค่าใช้จ่ายก่อนดำเนินการ", icon: "◫" },
  advance: { title: "ใบยืมเงินทดรองจ่าย", description: "เบิกเงินทดรองก่อนดำเนินงาน", icon: "↗" },
  petty: { title: "ใบเบิกเงินสดย่อย", description: "เบิกค่าใช้จ่ายและสรุปเงินทดรอง", icon: "฿" },
  clearance: { title: "รายละเอียดการเคลียร์เงินทดรองจ่าย", description: "เคลียร์ค่าใช้จ่ายพร้อมหลักฐาน", icon: "✓" },
  hr015: { title: "ขออนุมัติเดินทางนอกสถานที่", description: "HR-015 ขออนุมัติก่อนเดินทาง", icon: "รถ" },
  hr016: { title: "เบิกค่าใช้จ่ายเดินทาง", description: "HR-016 สรุปค่าใช้จ่ายหลังเดินทาง", icon: "ทริป" },
  handover: { title: "ใบส่งมอบงาน", description: "ส่งมอบงาน แนบภาพ และลงนามรับมอบ", icon: "ส่ง" },
};

const today = () => new Date().toISOString().slice(0, 10);
const blankItems = (): LineItem[] => Array.from({ length: 8 }, () => ({ detail: "", amount: "" }));
const blankSignatures = (): Signature[] => Array.from({ length: 4 }, () => ({ name: "", date: "", image: "" }));
const blankTravelRows = (): TravelApprovalRow[] => Array.from({ length: 12 }, () => ({ travelDate: "", destination: "", inspect: false, load: false, other: "" }));
const blankJourneys = (): TravelSegment[] => Array.from({ length: 3 }, () => ({ from: "", departDate: "", departTime: "", returnDate: "", returnTime: "", totalDays: "", totalHours: "" }));
const travelExpenses = (): LineItem[] => [
  { detail: "ค่าเบี้ยเลี้ยง", amount: "" },
  { detail: "ค่าอาหารในการเข้าร่วมประชุมสัมมนา (กรณีผู้จัดเลี้ยงไม่เลี้ยงอาหาร)", amount: "" },
  { detail: "ค่าที่พัก แบบประหยัด (ตามที่จ่ายจริง)", amount: "" },
  { detail: "ค่าพาหนะ / ค่าน้ำมันเชื้อเพลิง (กรณีใช้รถบริษัท)", amount: "" },
  { detail: "ค่าพาหนะ / ค่าน้ำมันเชื้อเพลิง (กรณีเดินทางโดยรถสาธารณะ)", amount: "" },
  { detail: "ค่าพาหนะ / ค่าน้ำมันเชื้อเพลิง (กรณีเดินทางโดยรถยนต์ส่วนบุคคล)", amount: "" },
  { detail: "อื่น ๆ ระบุ", amount: "" },
];

function makeInitial(template: TemplateId = "payment"): FormState {
  const date = today();
  const compact = date.replaceAll("-", "");
  const handoverItems = [
    { detail: "", amount: "" },
    { detail: "", amount: "" },
    { detail: "", amount: "" },
    { detail: "", amount: "" },
    { detail: "", amount: "" },
  ];
  return {
    template,
    documentNo: `${template === "payment" ? "PAY" : template === "advance" ? "ADV" : template === "petty" ? "PC" : template === "clearance" ? "CLR" : template === "handover" ? "HDO" : template.toUpperCase()}-${compact}`,
    date,
    requester: "",
    department: "",
    project: "",
    requiredDate: "",
    paymentMethod: "",
    accountName: "",
    accountType: "",
    bank: "",
    branch: "",
    accountNo: "",
    items: template === "hr016" ? travelExpenses() : template === "handover" ? handoverItems : blankItems(),
    advanceAmount: "",
    expenseAmount: "",
    settlementType: "",
    settlementAmount: "",
    note: "",
    signatures: blankSignatures(),
    companion: "",
    approvedBy: "",
    purposeType: "",
    purposeDetail: "",
    location: "",
    travelRows: blankTravelRows(),
    vehicleType: "",
    vehicleReg: "",
    approvalStatus: "",
    approvalOther: "",
    journeys: blankJourneys(),
    attachmentCount: "",
    totalWords: "",
    writingAt: "บริษัท ยั่งยืน เทคโนโลยี เซอร์วิส แอนด์ ซัพพลาย จำกัด",
    subject: "ส่งมอบงานและขอเบิกเงิน",
    recipient: "กรรมการผู้จัดการ",
    clientCompany: "",
    contractorCompany: "บริษัท ยั่งยืน เทคโนโลยี เซอร์วิส แอนด์ ซัพพลาย จำกัด",
    workDescription: "",
    workStartDate: "",
    workEndDate: "",
    closingText: "จึงทำหนังสือส่งมอบงานเพื่อยืนยันการแล้วเสร็จของงานและส่งมอบงาน",
    handoverPhotos: [],
  };
}

function money(value: number) {
  return value.toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function thaiDate(value: string) {
  if (!value) return "";
  const [y, m, d] = value.split("-");
  return `${d}/${m}/${Number(y) + 543}`;
}

export default function Home() {
  const [form, setForm] = useState<FormState>(() => makeInitial());
  const [records, setRecords] = useState<SavedRecord[]>([]);
  const [activeTab, setActiveTab] = useState<"create" | "history">("create");
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [paperSize, setPaperSize] = useState<PaperSize>("a5");

  const total = useMemo(
    () => form.items.reduce((sum, item) => sum + (Number(item.amount) || 0), 0),
    [form.items],
  );

  const filteredRecords = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return records;
    return records.filter((r) => `${r.documentNo} ${r.requester} ${r.department} ${templates[r.template].title}`.toLowerCase().includes(q));
  }, [records, search]);

  async function loadRecords() {
    try {
      setRecords((await getForms()) as SavedRecord[]);
    } catch {
      // A temporary history failure must not block form creation or printing.
    }
  }

  useEffect(() => {
    let active = true;
    getForms()
      .then((data) => {
        if (active) setRecords(data as SavedRecord[]);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  function selectTemplate(template: TemplateId) {
    setForm((current) => ({ ...makeInitial(template), requester: current.requester, department: current.department }));
    if ((template === "hr015" || template === "hr016") && paperSize === "a4-portrait") setPaperSize("a4");
    if (template === "handover") setPaperSize("a4-portrait");
    setActiveTab("create");
  }

  function updateItem(index: number, field: keyof LineItem, value: string) {
    setForm((current) => ({
      ...current,
      items: current.items.map((item, i) => (i === index ? { ...item, [field]: value } : item)),
    }));
  }

  function updateSignature(index: number, field: keyof Signature, value: string) {
    setForm((current) => ({
      ...current,
      signatures: current.signatures.map((signature, i) => (i === index ? { ...signature, [field]: value } : signature)),
    }));
  }

  async function uploadSignature(index: number, file?: File) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setNotice("ไฟล์ลายเซ็นต้องเป็นรูปภาพเท่านั้น");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setNotice("ไฟล์ลายเซ็นต้องมีขนาดไม่เกิน 5 MB");
      return;
    }
    try {
      const source = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const image = await new Promise<HTMLImageElement>((resolve, reject) => {
        const element = new Image();
        element.onload = () => resolve(element);
        element.onerror = reject;
        element.src = source;
      });
      const scale = Math.min(1, 420 / image.width, 140 / image.height);
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      const context = canvas.getContext("2d");
      if (!context) throw new Error("canvas");
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      updateSignature(index, "image", canvas.toDataURL("image/webp", 0.78));
      setNotice("แนบลายเซ็นเรียบร้อยแล้ว");
    } catch {
      setNotice("ไม่สามารถอ่านไฟล์ลายเซ็นนี้ได้ กรุณาเลือกไฟล์ใหม่");
    }
  }

  async function uploadHandoverPhotos(files?: FileList | null) {
    if (!files?.length) return;
    if (form.handoverPhotos.length + files.length > 9) {
      setNotice("แนบภาพหน้างานได้ไม่เกิน 9 ภาพต่อเอกสาร");
      return;
    }
    setSaving(true);
    setNotice("กำลังอัปโหลดภาพหน้างาน...");
    try {
      const uploaded: HandoverPhoto[] = [];
      for (const file of Array.from(files)) {
        if (!file.type.startsWith("image/")) throw new Error("กรุณาเลือกเฉพาะไฟล์รูปภาพ");
        if (file.size > 10 * 1024 * 1024) throw new Error("รูปภาพแต่ละไฟล์ต้องมีขนาดไม่เกิน 10 MB");
        const source = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });
        const image = await new Promise<HTMLImageElement>((resolve, reject) => {
          const element = new Image();
          element.onload = () => resolve(element);
          element.onerror = reject;
          element.src = source;
        });
        const scale = Math.min(1, 1800 / image.width, 1800 / image.height);
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));
        const context = canvas.getContext("2d");
        if (!context) throw new Error("ไม่สามารถเตรียมรูปภาพได้");
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.82));
        if (!blob) throw new Error("ไม่สามารถเตรียมรูปภาพได้");
        const data = await uploadHandoverPhoto(blob, `${file.name.replace(/\.[^.]+$/, "")}.webp`);
        uploaded.push({ key: data.key, url: data.url, caption: file.name.replace(/\.[^.]+$/, "") });
      }
      setForm((current) => ({ ...current, handoverPhotos: [...current.handoverPhotos, ...uploaded] }));
      setNotice(`แนบภาพหน้างานเรียบร้อยแล้ว ${uploaded.length} ภาพ`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "อัปโหลดภาพไม่สำเร็จ");
    } finally {
      setSaving(false);
    }
  }

  function updateHandoverPhoto(index: number, caption: string) {
    setForm((current) => ({
      ...current,
      handoverPhotos: current.handoverPhotos.map((photo, i) => (i === index ? { ...photo, caption } : photo)),
    }));
  }

  async function removeHandoverPhoto(index: number) {
    const photo = form.handoverPhotos[index];
    if (!photo) return;
    setForm((current) => ({ ...current, handoverPhotos: current.handoverPhotos.filter((_, i) => i !== index) }));
    await deleteHandoverPhoto(photo.key).catch(() => undefined);
  }

  function updateTravelRow(index: number, field: keyof TravelApprovalRow, value: string | boolean) {
    setForm((current) => ({ ...current, travelRows: current.travelRows.map((row, i) => (i === index ? { ...row, [field]: value } : row)) }));
  }

  function updateJourney(index: number, field: keyof TravelSegment, value: string) {
    setForm((current) => ({ ...current, journeys: current.journeys.map((row, i) => (i === index ? { ...row, [field]: value } : row)) }));
  }

  async function saveForm() {
    if (!form.requester.trim()) {
      setNotice(form.template === "handover" ? "กรุณาระบุชื่อผู้ส่งมอบ" : "กรุณาระบุชื่อผู้เบิก");
      return;
    }
    if (!form.template.startsWith("hr") && !form.items.some((item) => item.detail.trim())) {
      setNotice("กรุณาระบุรายละเอียดค่าใช้จ่ายอย่างน้อย 1 รายการ");
      return;
    }
    setSaving(true);
    setNotice("");
    try {
      const record = (await saveFormRecord(form, total)) as unknown as SavedRecord;
      setForm(record.payload);
      setNotice("บันทึกแบบฟอร์มเรียบร้อยแล้ว");
      await loadRecords();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "บันทึกไม่สำเร็จ");
    } finally {
      setSaving(false);
    }
  }

  function openRecord(record: SavedRecord) {
    setForm({ ...makeInitial(record.template), ...record.payload, id: record.id });
    setActiveTab("create");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function newForm() {
    setForm(makeInitial(form.template));
    setNotice("");
    setActiveTab("create");
  }

  function printForm() {
    window.print();
  }

  const isTravel = form.template === "hr015" || form.template === "hr016";
  const isHandover = form.template === "handover";
  const showSettlement = form.template === "petty" || form.template === "clearance";
  const signatureLabels = form.template === "handover"
    ? ["ผู้รับจ้าง/ผู้ปฏิบัติงาน", "ผู้ว่าจ้าง/หัวหน้าโครงการ"]
    : form.template === "hr015"
    ? ["ผู้ขออนุมัติ", "ผู้อนุมัติ"]
    : form.template === "hr016"
      ? ["ผู้ขอเบิกจ่าย", "ผู้อนุมัติ", "ผู้จ่ายเงิน", "ผู้รับเงิน"]
      : form.template === "clearance"
    ? ["ผู้เคลียร์ค่าใช้จ่าย", "ผู้อนุมัติ", "ผู้รับเคลียร์", "ผู้บันทึกบัญชี"]
    : ["ผู้อนุมัติ", "ผู้รับเงิน", "ผู้จ่าย", "ผู้บันทึกบัญชี"];

  const printRowCount = form.template === "payment" ? 9 : form.template === "advance" ? 8 : form.template === "petty" ? 9 : 8;

  return (
    <main className="app-shell">
      <header className="topbar no-print">
        <div className="brand-mark">
          <img src="/logo.png" alt="โลโก้ Yang Yuen Technology" />
        </div>
        <div className="brand-copy">
          <h1>YYT Form</h1>
          <p>ระบบสร้าง จัดเก็บ และพิมพ์แบบฟอร์มออนไลน์</p>
        </div>
        <div className="header-actions">
          <button className="btn btn-ghost" onClick={() => setActiveTab("history")}>ประวัติเอกสาร</button>
          <button className="btn btn-secondary" onClick={newForm}>+ สร้างเอกสารใหม่</button>
        </div>
      </header>

      <div className="workspace">
        <aside className="sidebar no-print">
          <p className="eyebrow">ประเภทแบบฟอร์ม</p>
          <div className="template-list">
            {(Object.keys(templates) as TemplateId[]).map((id) => (
              <button key={id} className={`template-card ${form.template === id ? "active" : ""}`} onClick={() => selectTemplate(id)}>
                <span className="template-icon">{templates[id].icon}</span>
                <span><strong>{templates[id].title}</strong><small>{templates[id].description}</small></span>
              </button>
            ))}
          </div>
          <div className="tip-card">
            <strong>พร้อมสำหรับงานจริง</strong>
            <p>ยอดรวมคำนวณอัตโนมัติ บันทึกค้นหาย้อนหลัง และเลือกพิมพ์กระดาษ A5 หรือ A4 ทั้งแนวนอนและแนวตั้งได้ทันที</p>
          </div>
        </aside>

        <section className="content-area">
          <div className="tabs no-print">
            <button className={activeTab === "create" ? "active" : ""} onClick={() => setActiveTab("create")}>สร้างเอกสาร</button>
            <button className={activeTab === "history" ? "active" : ""} onClick={() => setActiveTab("history")}>รายการที่บันทึก</button>
          </div>

          {activeTab === "history" ? (
            <section className="history-panel no-print">
              <div className="panel-heading">
                <div><p className="eyebrow">คลังเอกสาร</p><h2>รายการแบบฟอร์มที่บันทึก</h2></div>
                <input className="search-input" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="ค้นหาเลขที่เอกสาร ผู้เบิก หรือแผนก" />
              </div>
              <div className="history-table-wrap">
                <table className="history-table">
                  <thead><tr><th>เลขที่</th><th>ประเภท</th><th>ผู้เบิก</th><th>วันที่</th><th>ยอดรวม</th><th></th></tr></thead>
                  <tbody>
                    {filteredRecords.map((record) => (
                      <tr key={record.id}>
                        <td><strong>{record.documentNo}</strong></td><td>{templates[record.template].title}</td><td>{record.requester || "-"}<small>{record.department}</small></td><td>{thaiDate(record.formDate)}</td><td>{record.template === "handover" ? "-" : `${money(record.total)} บาท`}</td><td><button className="table-action" onClick={() => openRecord(record)}>เปิด</button></td>
                      </tr>
                    ))}
                    {!filteredRecords.length && <tr><td colSpan={6} className="empty-state">ยังไม่มีเอกสารที่ตรงกับการค้นหา</td></tr>}
                  </tbody>
                </table>
              </div>
            </section>
          ) : (
            <>
              <div className="editor-heading no-print">
                <div><p className="eyebrow">กำลังจัดทำ</p><h2>{templates[form.template].title}</h2></div>
                <div className="status-pill">บันทึกอัตโนมัติเมื่อกดบันทึก</div>
              </div>

              <section className="form-card no-print">
                {isHandover ? (
                  <>
                    <div className="field-grid three">
                      <label>เลขที่เอกสาร<input value={form.documentNo} onChange={(e) => setForm({ ...form, documentNo: e.target.value })} /></label>
                      <label>วันที่จัดทำ<input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></label>
                      <label>เขียนที่<input value={form.writingAt} onChange={(e) => setForm({ ...form, writingAt: e.target.value })} /></label>
                    </div>
                    <div className="field-grid two">
                      <label>เรื่อง<input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} /></label>
                      <label>เรียน<input value={form.recipient} onChange={(e) => setForm({ ...form, recipient: e.target.value })} /></label>
                    </div>
                    <div className="field-grid two">
                      <label>บริษัทผู้ว่าจ้าง<input value={form.clientCompany} onChange={(e) => setForm({ ...form, clientCompany: e.target.value })} placeholder="ชื่อบริษัทลูกค้า/ผู้ว่าจ้าง" /></label>
                      <label>บริษัทผู้รับจ้าง<input value={form.contractorCompany} onChange={(e) => setForm({ ...form, contractorCompany: e.target.value })} /></label>
                    </div>
                    <label className="note-field">รายละเอียดงานที่ได้รับมอบหมาย<textarea value={form.workDescription} onChange={(e) => setForm({ ...form, workDescription: e.target.value })} rows={3} placeholder="เช่น ย้ายตำแหน่งจุดชั่งและอุปกรณ์ต่อพ่วง" /></label>
                    <div className="field-grid two">
                      <label>วันที่เริ่มดำเนินงาน<input type="date" value={form.workStartDate} onChange={(e) => setForm({ ...form, workStartDate: e.target.value })} /></label>
                      <label>วันที่แล้วเสร็จ<input type="date" value={form.workEndDate} onChange={(e) => setForm({ ...form, workEndDate: e.target.value })} /></label>
                    </div>
                    <div className="section-title"><span>รายการงานที่ส่งมอบ</span><button onClick={() => setForm({ ...form, items: [...form.items, { detail: "", amount: "" }] })}>+ เพิ่มรายการ</button></div>
                    <div className="handover-item-editor">
                      {form.items.map((item, index) => <div className="handover-item-row" key={index}>
                        <span>{index + 1}</span>
                        <input value={item.detail} onChange={(e) => updateItem(index, "detail", e.target.value)} placeholder="ระบุรายการงาน/อุปกรณ์ที่ส่งมอบ" />
                        <button className="remove-row" aria-label="ลบรายการ" onClick={() => setForm({ ...form, items: form.items.filter((_, i) => i !== index) })}>×</button>
                      </div>)}
                    </div>
                    <label className="note-field">ข้อความยืนยันการส่งมอบ<textarea value={form.closingText} onChange={(e) => setForm({ ...form, closingText: e.target.value })} rows={2} /></label>
                    <div className="section-title"><span>ภาพจากหน้างาน</span><label className="photo-upload">+ แนบรูปภาพ<input type="file" multiple accept="image/png,image/jpeg,image/webp" onChange={(e) => uploadHandoverPhotos(e.target.files)} /></label></div>
                    <div className="handover-photo-editor">
                      {form.handoverPhotos.map((photo, index) => <div key={photo.key} className="handover-photo-card">
                        <img src={photo.url} alt={photo.caption || `ภาพหน้างาน ${index + 1}`} />
                        <input value={photo.caption} onChange={(e) => updateHandoverPhoto(index, e.target.value)} placeholder="คำอธิบายภาพ" />
                        <button type="button" onClick={() => removeHandoverPhoto(index)}>ลบภาพ</button>
                      </div>)}
                      {!form.handoverPhotos.length && <p className="photo-empty">ยังไม่ได้แนบภาพหน้างาน</p>}
                    </div>
                    <div className="signature-editor two-signatures">
                      {signatureLabels.map((label, index) => <div key={label}><strong>{label}{index === 0 ? " *" : ""}</strong><input value={form.signatures[index]?.name || ""} onChange={(e) => index === 0 ? setForm({ ...form, requester: e.target.value, signatures: form.signatures.map((s, i) => i === 0 ? { ...s, name: e.target.value } : s) }) : updateSignature(index, "name", e.target.value)} placeholder="ชื่อผู้ลงนาม" /><input type="date" value={form.signatures[index]?.date || ""} onChange={(e) => updateSignature(index, "date", e.target.value)} /><label className="signature-upload">แนบลายเซ็น<input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => uploadSignature(index, e.target.files?.[0])} /></label>{form.signatures[index]?.image && <div className="signature-preview"><img src={form.signatures[index].image} alt={`ลายเซ็น ${label}`} /><button type="button" onClick={() => updateSignature(index, "image", "")}>ลบ</button></div>}</div>)}
                    </div>
                  </>
                ) : isTravel ? (
                  <>
                    <div className="field-grid three">
                      <label>เลขที่เอกสาร<input value={form.documentNo} onChange={(e) => setForm({ ...form, documentNo: e.target.value })} /></label>
                      <label>วันที่จัดทำ<input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></label>
                      <label>แผนก<input value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} /></label>
                    </div>
                    <div className="field-grid two">
                      <label>ชื่อผู้ขอ <span>*</span><input value={form.requester} onChange={(e) => setForm({ ...form, requester: e.target.value })} placeholder="ชื่อ-นามสกุล" /></label>
                      <label>ผู้ร่วมเดินทาง<input value={form.companion} onChange={(e) => setForm({ ...form, companion: e.target.value })} placeholder="ชื่อ-นามสกุล (ถ้ามี)" /></label>
                    </div>

                    {form.template === "hr015" ? (
                      <>
                        <div className="section-title"><span>รายละเอียดการเดินทางและงานที่ปฏิบัติ</span></div>
                        <div className="travel-editor-wrap">
                          <table className="travel-editor-table">
                            <thead><tr><th>ลำดับ</th><th>วันเดินทางไป-กลับ</th><th>บริษัท / หน่วยงาน / อำเภอ / จังหวัด</th><th>ตรวจยาง</th><th>ขึ้นยาง</th><th>อื่น ๆ ระบุรายละเอียด</th></tr></thead>
                            <tbody>{form.travelRows.map((row, index) => <tr key={index}>
                              <td>{index + 1}</td>
                              <td><input value={row.travelDate} onChange={(e) => updateTravelRow(index, "travelDate", e.target.value)} /></td>
                              <td><input value={row.destination} onChange={(e) => updateTravelRow(index, "destination", e.target.value)} /></td>
                              <td><input type="checkbox" checked={row.inspect} onChange={(e) => updateTravelRow(index, "inspect", e.target.checked)} /></td>
                              <td><input type="checkbox" checked={row.load} onChange={(e) => updateTravelRow(index, "load", e.target.checked)} /></td>
                              <td><input value={row.other} onChange={(e) => updateTravelRow(index, "other", e.target.value)} /></td>
                            </tr>)}</tbody>
                          </table>
                        </div>
                        <div className="settlement-box">
                          <div className="settlement-choice">
                            <strong>พาหนะ:</strong>
                            <label><input type="radio" name="vehicle" checked={form.vehicleType === "personal"} onChange={() => setForm({ ...form, vehicleType: "personal" })} /> รถยนต์ส่วนบุคคล</label>
                            <label><input type="radio" name="vehicle" checked={form.vehicleType === "company"} onChange={() => setForm({ ...form, vehicleType: "company" })} /> รถยนต์บริษัท</label>
                            <input value={form.vehicleReg} onChange={(e) => setForm({ ...form, vehicleReg: e.target.value })} placeholder="ทะเบียนรถ" />
                          </div>
                          <div className="settlement-choice approval-choice">
                            <strong>ผลอนุมัติ:</strong>
                            <label><input type="radio" name="approval" checked={form.approvalStatus === "approved"} onChange={() => setForm({ ...form, approvalStatus: "approved" })} /> อนุมัติ</label>
                            <label><input type="radio" name="approval" checked={form.approvalStatus === "rejected"} onChange={() => setForm({ ...form, approvalStatus: "rejected" })} /> ไม่อนุมัติ</label>
                            <label><input type="radio" name="approval" checked={form.approvalStatus === "other"} onChange={() => setForm({ ...form, approvalStatus: "other" })} /> อื่น ๆ</label>
                            <input value={form.approvalOther} onChange={(e) => setForm({ ...form, approvalOther: e.target.value })} placeholder="ระบุ" />
                          </div>
                        </div>
                      </>
                    ) : (
                      <>
                        <label className="note-field">ได้รับอนุมัติจาก<input value={form.approvedBy} onChange={(e) => setForm({ ...form, approvedBy: e.target.value })} /></label>
                        <div className="settlement-box">
                          <div className="settlement-choice purpose-choice">
                            <strong>งานที่ปฏิบัติ:</strong>
                            <label><input type="radio" name="purpose" checked={form.purposeType === "meeting"} onChange={() => setForm({ ...form, purposeType: "meeting" })} /> ประชุม / สัมมนา / อบรม</label>
                            <label><input type="radio" name="purpose" checked={form.purposeType === "rubber"} onChange={() => setForm({ ...form, purposeType: "rubber" })} /> ขึ้นยาง / ตรวจยาง</label>
                            <label><input type="radio" name="purpose" checked={form.purposeType === "other"} onChange={() => setForm({ ...form, purposeType: "other" })} /> อื่น ๆ</label>
                          </div>
                          <label className="note-field">เรื่อง / รายละเอียด<input value={form.purposeDetail} onChange={(e) => setForm({ ...form, purposeDetail: e.target.value })} /></label>
                          <label className="note-field">สถานที่ปฏิบัติงาน / อำเภอ / จังหวัด<input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} /></label>
                        </div>
                        <div className="section-title"><span>ช่วงเวลาการเดินทาง</span></div>
                        <div className="journey-editor">
                          {form.journeys.map((journey, index) => <div className="journey-card" key={index}>
                            <strong>{index + 1}</strong>
                            <label>ออกจากบริษัท/บ้านพัก<input value={journey.from} onChange={(e) => updateJourney(index, "from", e.target.value)} /></label>
                            <label>วันที่ออก<input type="date" value={journey.departDate} onChange={(e) => updateJourney(index, "departDate", e.target.value)} /></label>
                            <label>เวลาออก<input type="time" value={journey.departTime} onChange={(e) => updateJourney(index, "departTime", e.target.value)} /></label>
                            <label>วันที่กลับ<input type="date" value={journey.returnDate} onChange={(e) => updateJourney(index, "returnDate", e.target.value)} /></label>
                            <label>เวลากลับ<input type="time" value={journey.returnTime} onChange={(e) => updateJourney(index, "returnTime", e.target.value)} /></label>
                            <label>รวม (วัน)<input type="number" min="0" value={journey.totalDays} onChange={(e) => updateJourney(index, "totalDays", e.target.value)} /></label>
                            <label>รวม (ชม.)<input type="number" min="0" value={journey.totalHours} onChange={(e) => updateJourney(index, "totalHours", e.target.value)} /></label>
                          </div>)}
                        </div>
                        <div className="section-title"><span>รายการค่าใช้จ่าย</span></div>
                        <div className="item-editor">
                          <div className="item-editor-head"><span>ลำดับ</span><span>รายการ</span><span>จำนวนเงิน (บาท)</span><span></span></div>
                          {form.items.map((item, index) => <div className="item-editor-row" key={index}>
                            <span className="row-number">5.{index + 1}</span>
                            <input value={item.detail} onChange={(e) => updateItem(index, "detail", e.target.value)} />
                            <input className="amount-input" type="number" min="0" step="0.01" value={item.amount} onChange={(e) => updateItem(index, "amount", e.target.value)} placeholder="0.00" />
                            <span></span>
                          </div>)}
                        </div>
                        <div className="total-bar"><span>รวมเป็นเงิน</span><strong>{money(total)} บาท</strong></div>
                        <div className="field-grid two travel-summary-fields">
                          <label>รวมเป็นเงิน (ตัวอักษร)<input value={form.totalWords} onChange={(e) => setForm({ ...form, totalWords: e.target.value })} /></label>
                          <label>จำนวนหลักฐาน (ฉบับ)<input type="number" min="0" value={form.attachmentCount} onChange={(e) => setForm({ ...form, attachmentCount: e.target.value })} /></label>
                        </div>
                      </>
                    )}
                    <div className={`signature-editor ${form.template === "hr015" ? "two-signatures" : ""}`}>
                      {signatureLabels.map((label, index) => <div key={label}><strong>{label}</strong><input value={form.signatures[index]?.name || ""} onChange={(e) => updateSignature(index, "name", e.target.value)} placeholder="ชื่อผู้ลงนาม" /><input type="date" value={form.signatures[index]?.date || ""} onChange={(e) => updateSignature(index, "date", e.target.value)} /><label className="signature-upload">แนบลายเซ็น<input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => uploadSignature(index, e.target.files?.[0])} /></label>{form.signatures[index]?.image && <div className="signature-preview"><img src={form.signatures[index].image} alt={`ลายเซ็น ${label}`} /><button type="button" onClick={() => updateSignature(index, "image", "")}>ลบ</button></div>}</div>)}
                    </div>
                  </>
                ) : (
                  <>
                <div className="field-grid three">
                  <label>เลขที่เอกสาร<input value={form.documentNo} onChange={(e) => setForm({ ...form, documentNo: e.target.value })} /></label>
                  <label>วันที่<input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></label>
                  <label>แผนก<input value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} placeholder="เช่น บัญชี" /></label>
                </div>
                <div className="field-grid two">
                  <label>ผู้เบิก <span>*</span><input value={form.requester} onChange={(e) => setForm({ ...form, requester: e.target.value })} placeholder="ชื่อ-นามสกุล" /></label>
                  <label>อ้างอิงโครงการ<input value={form.project} onChange={(e) => setForm({ ...form, project: e.target.value })} placeholder="ชื่อหรือรหัสโครงการ" /></label>
                </div>
                {form.template === "advance" && (
                  <div className="field-grid two">
                    <label>ต้องการรับเงินวันที่<input type="date" value={form.requiredDate} onChange={(e) => setForm({ ...form, requiredDate: e.target.value })} /></label>
                    <label>ชื่อบัญชี<input value={form.accountName} onChange={(e) => setForm({ ...form, accountName: e.target.value })} /></label>
                  </div>
                )}

                <div className="section-title"><span>รายการค่าใช้จ่าย</span><button onClick={() => setForm({ ...form, items: [...form.items, { detail: "", amount: "" }] })}>+ เพิ่มรายการ</button></div>
                <div className="item-editor">
                  <div className="item-editor-head"><span>ลำดับ</span><span>รายละเอียด</span><span>จำนวนเงิน (บาท)</span><span></span></div>
                  {form.items.map((item, index) => (
                    <div className="item-editor-row" key={index}>
                      <span className="row-number">{index + 1}</span>
                      <input value={item.detail} onChange={(e) => updateItem(index, "detail", e.target.value)} placeholder="ระบุรายละเอียดค่าใช้จ่าย" />
                      <input className="amount-input" type="number" min="0" step="0.01" value={item.amount} onChange={(e) => updateItem(index, "amount", e.target.value)} placeholder="0.00" />
                      <button className="remove-row" aria-label="ลบรายการ" onClick={() => setForm({ ...form, items: form.items.filter((_, i) => i !== index) })}>×</button>
                    </div>
                  ))}
                </div>
                <div className="total-bar"><span>รวมจำนวนเงินทั้งสิ้น</span><strong>{money(total)} บาท</strong></div>

                {showSettlement && (
                  <div className="settlement-box">
                    <div className="field-grid two">
                      <label>เบิกเงินทดรองไป<input type="number" value={form.advanceAmount} onChange={(e) => setForm({ ...form, advanceAmount: e.target.value })} placeholder="0.00" /></label>
                      <label>ค่าใช้จ่ายใช้ไป<input type="number" value={form.expenseAmount} onChange={(e) => setForm({ ...form, expenseAmount: e.target.value })} placeholder="0.00" /></label>
                    </div>
                    <div className="settlement-choice">
                      <label><input type="radio" name="settlement" checked={form.settlementType === "pay_more"} onChange={() => setForm({ ...form, settlementType: "pay_more" })} /> จ่ายเพิ่ม</label>
                      <label><input type="radio" name="settlement" checked={form.settlementType === "refund"} onChange={() => setForm({ ...form, settlementType: "refund" })} /> รับคืน</label>
                      <input type="number" value={form.settlementAmount} onChange={(e) => setForm({ ...form, settlementAmount: e.target.value })} placeholder="จำนวนเงิน" />
                    </div>
                  </div>
                )}

                {form.template === "advance" && (
                  <div className="settlement-box">
                    <div className="settlement-choice">
                      {(["cash", "cheque", "transfer"] as const).map((method) => (
                        <label key={method}><input type="radio" name="paymentMethod" checked={form.paymentMethod === method} onChange={() => setForm({ ...form, paymentMethod: method })} /> {method === "cash" ? "เงินสด" : method === "cheque" ? "เช็ค" : "โอนเข้าบัญชี"}</label>
                      ))}
                    </div>
                    <div className="field-grid three payment-fields">
                      <label>ประเภทบัญชี<input value={form.accountType} onChange={(e) => setForm({ ...form, accountType: e.target.value })} /></label>
                      <label>ธนาคาร<input value={form.bank} onChange={(e) => setForm({ ...form, bank: e.target.value })} /></label>
                      <label>สาขา<input value={form.branch} onChange={(e) => setForm({ ...form, branch: e.target.value })} /></label>
                    </div>
                    <label>เลขที่บัญชี<input value={form.accountNo} onChange={(e) => setForm({ ...form, accountNo: e.target.value })} /></label>
                  </div>
                )}

                <label className="note-field">หมายเหตุ<textarea value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} rows={2} placeholder="รายละเอียดเพิ่มเติม (ถ้ามี)" /></label>
                <div className="signature-editor">
                  {signatureLabels.map((label, index) => (
                    <div key={label}><strong>{label}</strong><input value={form.signatures[index]?.name || ""} onChange={(e) => updateSignature(index, "name", e.target.value)} placeholder="ชื่อผู้ลงนาม" /><input type="date" value={form.signatures[index]?.date || ""} onChange={(e) => updateSignature(index, "date", e.target.value)} /><label className="signature-upload">แนบลายเซ็น<input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => uploadSignature(index, e.target.files?.[0])} /></label>{form.signatures[index]?.image && <div className="signature-preview"><img src={form.signatures[index].image} alt={`ลายเซ็น ${label}`} /><button type="button" onClick={() => updateSignature(index, "image", "")}>ลบ</button></div>}</div>
                  ))}
                </div>
                  </>
                )}
                {notice && <div className={`notice ${notice.includes("เรียบร้อย") ? "success" : ""}`}>{notice}</div>}
                <div className="form-actions">
                  <button className="btn btn-ghost" onClick={newForm}>ล้างข้อมูล</button>
                  <label className="paper-size-control">
                    <span>ขนาดกระดาษ</span>
                    <select value={paperSize} onChange={(e) => setPaperSize(e.target.value as PaperSize)} aria-label="เลือกขนาดกระดาษสำหรับพิมพ์">
                      {isHandover ? <option value="a4-portrait">A4 แนวตั้ง</option> : <>
                        <option value="a5">A5 {isTravel ? "แนวตั้ง" : "แนวนอน"}</option>
                        <option value="a4">A4 {isTravel ? "แนวตั้ง" : "แนวนอน"}</option>
                        {!isTravel && <option value="a4-portrait">A4 แนวตั้ง</option>}
                      </>}
                    </select>
                  </label>
                  <button className="btn btn-outline" onClick={printForm}>พิมพ์ / บันทึก PDF</button>
                  <button className="btn btn-primary" disabled={saving} onClick={saveForm}>{saving ? "กำลังบันทึก..." : form.id ? "บันทึกการแก้ไข" : "บันทึกเอกสาร"}</button>
                </div>
              </section>

              <section className={`print-sheet paper-${isHandover ? "a4-portrait" : paperSize} print-${form.template}`} aria-label="ตัวอย่างเอกสารสำหรับพิมพ์">
                {isHandover ? (
                  <div className="handover-document">
                    <article className="handover-page handover-letter-page">
                      <header className="handover-letterhead">
                        <img src="/logo.png" alt="โลโก้ Yang Yuen Technology" />
                        <div><strong>YANGYUEN TECHNOLOGY SERVICE AND SUPPLY CO., LTD.</strong><em>“Driven by Innovation, Delivered with Care, Growing Together Sustainably.”</em><span>541 M.3 Chandi, Chawang, Nakhon Si Thammarat 80250, Thailand</span></div>
                      </header>
                      <h2>ใบส่งมอบงาน</h2>
                      <div className="handover-meta"><p>เขียนที่ <u>{form.writingAt}</u></p><p>วันที่ <u>{thaiDate(form.date)}</u></p></div>
                      <div className="handover-correspondence"><p><b>เรื่อง</b> <span>{form.subject}</span></p><p><b>เรียน</b> <span>{form.recipient}{form.clientCompany ? ` ${form.clientCompany}` : ""}</span></p></div>
                      <p className="handover-paragraph">ตามที่ <b>{form.clientCompany || "บริษัทผู้ว่าจ้าง"}</b> ได้ให้ความไว้วางใจกับ <b>{form.contractorCompany}</b> ให้ดำเนินงาน {form.workDescription || "ตามที่ได้รับมอบหมาย"} และในวันที่ <b>{thaiDate(form.workStartDate) || "...................."}</b> ถึงวันที่ <b>{thaiDate(form.workEndDate) || "...................."}</b> ทาง {form.contractorCompany} ได้ดำเนินงานและส่งมอบรายการดังนี้</p>
                      <ol className="handover-work-list">{form.items.filter((item) => item.detail.trim()).map((item, index) => <li key={index}>{item.detail}</li>)}</ol>
                      <p className="handover-paragraph">ดังนั้น {form.contractorCompany} {form.closingText}</p>
                      <p className="handover-regards">ขอแสดงความนับถือ</p>
                      <div className="handover-signature-block first">
                        {form.signatures[0]?.image && <img src={form.signatures[0].image} alt="ลายเซ็นผู้ส่งมอบ" />}
                        <p>( {form.signatures[0]?.name || "........................................................"} )</p>
                        <strong>ผู้รับจ้าง/ผู้ปฏิบัติงาน</strong>
                        <small>วันที่ {thaiDate(form.signatures[0]?.date || "")}</small>
                      </div>
                      <p className="handover-acceptance">ได้ตรวจรับ/รับมอบงานจ้างตามที่ได้ตกลงกับผู้รับจ้างเรียบร้อยแล้ว</p>
                      <div className="handover-signature-block second">
                        {form.signatures[1]?.image && <img src={form.signatures[1].image} alt="ลายเซ็นผู้รับมอบ" />}
                        <p>( {form.signatures[1]?.name || "........................................................"} )</p>
                        <strong>ผู้ว่าจ้าง/หัวหน้าโครงการ</strong>
                        <small>วันที่ {thaiDate(form.signatures[1]?.date || "")}</small>
                      </div>
                    </article>
                    {Array.from({ length: Math.max(1, Math.ceil(form.handoverPhotos.length / 3)) }).map((_, pageIndex) => (
                      <article className="handover-page handover-photo-page" key={pageIndex}>
                        <header><img src="/logo.png" alt="โลโก้ Yang Yuen Technology" /><div><strong>YANGYUEN TECHNOLOGY SERVICE AND SUPPLY CO., LTD.</strong><span>เอกสารแนบใบส่งมอบงาน เลขที่ {form.documentNo}</span></div></header>
                        <h2>ภาพจากหน้างาน</h2>
                        <div className="handover-photo-print-grid">
                          {form.handoverPhotos.slice(pageIndex * 3, pageIndex * 3 + 3).map((photo, index) => <figure key={photo.key}><img src={photo.url} alt={photo.caption || `ภาพหน้างาน ${pageIndex * 3 + index + 1}`} /><figcaption>{photo.caption || `ภาพหน้างาน ${pageIndex * 3 + index + 1}`}</figcaption></figure>)}
                          {!form.handoverPhotos.length && <div className="handover-photo-placeholder">พื้นที่สำหรับแนบภาพจากหน้างาน</div>}
                        </div>
                      </article>
                    ))}
                  </div>
                ) : isTravel ? (
                  form.template === "hr015" ? (
                    <div className="hr-form hr015-form">
                      <header className="hr-header"><img className="print-yyt-logo" src="/logo.png" alt="โลโก้ Yang Yuen Technology" /><strong>บริษัท แอล.ที.การยาง จำกัด</strong><h2>แบบฟอร์มการขออนุมัติเดินทางไปปฏิบัติงานนอกสถานที่</h2></header>
                      <div className="hr-line">1. ข้าพเจ้า นาย/นาง/นางสาว <u>{form.requester}</u></div>
                      <div className="hr-line indent">พร้อมด้วยนาย/นาง/นางสาว <u>{form.companion}</u></div>
                      <div className="hr-line">2. ขออนุมัติเดินทางไปปฏิบัติงานนอกสถานที่ ตามรายละเอียดดังนี้</div>
                      <table className="hr-table hr015-table"><thead><tr><th rowSpan={2}>ลำดับ<br />ที่</th><th rowSpan={2}>วันเดินทางไป - กลับ</th><th rowSpan={2}>บริษัท/หน่วยงาน/อำเภอ/จังหวัด</th><th colSpan={3}>งานที่ปฏิบัติ</th></tr><tr><th>ตรวจ<br />ยาง</th><th>ขึ้น<br />ยาง</th><th>อื่นๆ ระบุรายละเอียด</th></tr></thead><tbody>
                        {form.travelRows.map((row, index) => <tr key={index}><td>{index + 1}</td><td>{row.travelDate}</td><td>{row.destination}</td><td>{row.inspect ? "✓" : ""}</td><td>{row.load ? "✓" : ""}</td><td>{row.other}</td></tr>)}
                      </tbody></table>
                      <div className="hr-line vehicle-line">3. ขออนุมัติเดินทางโดยใช้รถยนต์ <i className={form.vehicleType === "personal" ? "checked" : ""}></i> ส่วนบุคคล <i className={form.vehicleType === "company" ? "checked" : ""}></i> บริษัทฯ ทะเบียนรถ <u>{form.vehicleReg}</u></div>
                      <div className="hr-line indent">จึงเรียนมาเพื่อโปรดพิจารณา</div>
                      <div className="hr-signature single-right"><span>ลงชื่อ <u>{form.signatures[0]?.image ? <img className="signature-print-image" src={form.signatures[0].image} alt="ลายเซ็นผู้ขออนุมัติ" /> : form.signatures[0]?.name}</u></span><span>( <u>{form.signatures[0]?.name}</u> )</span><strong>ผู้ขออนุมัติ</strong><span>วันที่ <u>{thaiDate(form.signatures[0]?.date || "")}</u></span></div>
                      <div className="hr-line approval-line"><i className={form.approvalStatus === "approved" ? "checked" : ""}></i> อนุมัติ <i className={form.approvalStatus === "rejected" ? "checked" : ""}></i> ไม่อนุมัติ <i className={form.approvalStatus === "other" ? "checked" : ""}></i> อื่น ๆ <u>{form.approvalOther}</u></div>
                      <div className="hr-signature single-right"><span>ลงชื่อ <u>{form.signatures[1]?.image ? <img className="signature-print-image" src={form.signatures[1].image} alt="ลายเซ็นผู้อนุมัติ" /> : form.signatures[1]?.name}</u></span><span>( <u>{form.signatures[1]?.name}</u> )</span><strong>ผู้อนุมัติ</strong><span>วันที่ <u>{thaiDate(form.signatures[1]?.date || "")}</u></span></div>
                      <footer className="hr-code">HR-015/PM-HR-01/แก้ไขเมื่อ 25-08-68</footer>
                    </div>
                  ) : (
                    <div className="hr-form hr016-form">
                      <header className="hr-header"><img className="print-yyt-logo" src="/logo.png" alt="โลโก้ Yang Yuen Technology" /><h2>แบบฟอร์มขอเบิกค่าใช้จ่ายในการเดินทางไปปฏิบัติงานนอกสถานที่</h2><strong>เข้าร่วมประชุม/ สัมมนา/ อบรม/ตรวจยาง/ขึ้นยาง</strong></header>
                      <div className="hr-line">1. ข้าพเจ้า นาย/นาง/นางสาว <u>{form.requester}</u> พร้อมด้วย นาย/นาง/นางสาว <u>{form.companion}</u></div>
                      <div className="hr-line">2. ได้รับอนุมัติจาก <u>{form.approvedBy}</u></div>
                      <div className="hr-line">3. ให้เดินทางไปปฏิบัติงาน</div>
                      <div className="hr-line indent"><i className={form.purposeType === "meeting" ? "checked" : ""}></i> เข้าร่วมประชุม/สัมมนา/อบรม เรื่อง <u>{form.purposeType === "meeting" ? form.purposeDetail : ""}</u></div>
                      <div className="hr-line indent"><i className={form.purposeType === "rubber" ? "checked" : ""}></i> ขึ้นยาง/ตรวจยาง &nbsp; <i className={form.purposeType === "other" ? "checked" : ""}></i> อื่น ๆ <u>{form.purposeType !== "meeting" ? form.purposeDetail : ""}</u></div>
                      <div className="hr-line">4. ณ (สถานที่ปฏิบัติงาน/อำเภอ/จังหวัด) <u>{form.location}</u></div>
                      {form.journeys.map((j, index) => <div className="journey-print" key={index}><div>{index + 1}. ได้ออกเดินทางจากบริษัท/บ้านพัก <u>{j.from}</u> วันที่/เดือน/พ.ศ. <u>{thaiDate(j.departDate)}</u> เวลา <u>{j.departTime}</u></div><div>กลับมาถึงบริษัท/บ้านพัก วันที่/เดือน/พ.ศ. <u>{thaiDate(j.returnDate)}</u> เวลา <u>{j.returnTime}</u> รวมเวลาไปปฏิบัติงาน <u>{j.totalDays}</u> วัน <u>{j.totalHours}</u> ชม.</div></div>)}
                      <div className="hr-line">5. จึงขอเบิกค่าใช้จ่าย ดังนี้</div>
                      <table className="hr-table hr016-table"><thead><tr><th>ลำดับ</th><th>รายการ</th><th>รวมเป็นเงิน</th></tr></thead><tbody>
                        {form.items.map((item, index) => <tr key={index}><td>5.{index + 1}</td><td>{item.detail}</td><td>{item.amount ? money(Number(item.amount)) : ""}</td></tr>)}
                        <tr><td colSpan={2} className="right"><strong>รวมเป็นเงิน(ตัวเลข)</strong></td><td><strong>{money(total)}</strong></td></tr>
                        <tr><td colSpan={3}>รวมเป็นเงิน(ตัวอักษร) <u>{form.totalWords}</u></td></tr>
                      </tbody></table>
                      <div className="hr-line">ได้แนบหลักฐานการเบิกจ่ายมาพร้อมนี้ จำนวน <u className="short">{form.attachmentCount}</u> ฉบับ</div>
                      <div className="hr-signature-grid">{signatureLabels.map((label, index) => <div key={label}><span>ลงชื่อ <u>{form.signatures[index]?.image ? <img className="signature-print-image" src={form.signatures[index].image} alt={`ลายเซ็น ${label}`} /> : form.signatures[index]?.name}</u></span><span>( <u>{form.signatures[index]?.name}</u> )</span><strong>{label}</strong><span>วันที่ <u>{thaiDate(form.signatures[index]?.date || "")}</u></span></div>)}</div>
                      <div className="hr-note-title">หมายเหตุ:</div>
                      <table className="rate-table"><thead><tr><th colSpan={4}>อัตราค่าเบี้ยเลี้ยง</th><th colSpan={2}>อัตราค่าพาหนะกรณีเดินทางโดยรถยนต์ส่วนบุคคล</th></tr><tr><th colSpan={4}>ระยะเวลาปฏิบัติงาน/อัตราค่าเบี้ยเลี้ยง</th><th colSpan={2}>ระยะทาง/อัตราค่าน้ำมันเชื้อเพลิง</th></tr></thead><tbody><tr><td>3-6 ชม.</td><td>6-8 ชม.</td><td>8-12 ชม.</td><td>เกิน 12 ชม.</td><td>0-80 กม.</td><td>81 กม.ต่อไป</td></tr><tr><td>100 บาท</td><td>150 บาท</td><td>200 บาท</td><td>300 บาท</td><td>6.09 บาทต่อ กม.</td><td>4.06 บาทต่อ กม.</td></tr></tbody></table>
                      <footer className="hr-code">HR-016/PM-HR-01/แก้ไขเมื่อ 20-06-67</footer>
                    </div>
                  )
                ) : (
                <div className="original-form">
                  <div className="original-company-row">
                    <strong className="company-with-logo"><img className="print-yyt-logo" src="/logo.png" alt="โลโก้ Yang Yuen Technology" /> บริษัท แอล.ที.การยาง จำกัด</strong>
                    <span>วันที่ <u>{thaiDate(form.date)}</u></span>
                  </div>
                  <div className="original-title">{templates[form.template].title}</div>

                  {form.template !== "clearance" && (
                    <>
                      <div className="original-meta split"><span>ผู้เบิก <u>{form.requester}</u></span><span>แผนก <u>{form.department}</u></span></div>
                      <div className="original-meta"><span>อ้างอิงโครงการ <u>{form.project}</u></span></div>
                    </>
                  )}

                  {form.template === "advance" && (
                    <div className="advance-intro">ขอเบิกเงินทดรองจ่ายเพื่อใช้ในการดำเนินการ ขอเบิกเงินทดรองจ่ายประจำวันที่ <u>{thaiDate(form.requiredDate)}</u></div>
                  )}
                  {form.template === "clearance" && (
                    <div className="clearance-heading"><strong>รายละเอียดการเคลียร์เงินทดรองจ่าย</strong><span>วันที่ <u>{thaiDate(form.date)}</u></span><small>(บิลค่าใช้จ่ายต้องสามารถพิสูจน์ตัวผู้ขาย / ผู้รับเงิน และออกบิลในนาม บริษัท แอล.ที.การยาง จำกัด เท่านั้น)</small></div>
                  )}
                  {form.template === "advance" && <div className="table-caption">รายละเอียดค่าใช้จ่ายที่คาดว่าจะจ่ายมีดังนี้</div>}

                  <table className="print-table original-table">
                    <thead><tr><th>ลำดับ</th><th>รายละเอียด</th><th>จำนวนเงิน</th></tr></thead>
                    <tbody>
                      {Array.from({ length: Math.max(printRowCount, form.items.length) }).map((_, index) => {
                        const item = form.items[index];
                        return <tr key={index}><td>{item?.detail || item?.amount ? index + 1 : ""}</td><td>{item?.detail || ""}</td><td>{item?.amount ? money(Number(item.amount)) : ""}</td></tr>;
                      })}
                      <tr className="print-total"><td colSpan={2}>{form.template === "advance" ? "รวมเบิกเงินทดรองทั้งสิ้น" : form.template === "clearance" ? "รวมค่าใช้จ่ายทั้งสิ้น" : "รวมจำนวนเงินทั้งสิ้น"}</td><td>{money(total)}</td></tr>
                    </tbody>
                  </table>

                  {form.template === "advance" && (
                    <>
                      <div className="payment-request"><span>ต้องการรับเงินวันที่ <u>{thaiDate(form.requiredDate)}</u></span><span>โดย <i className={form.paymentMethod === "cash" ? "checked" : ""}></i> เงินสด</span><span><i className={form.paymentMethod === "cheque" ? "checked" : ""}></i> เช็ค</span><span><i className={form.paymentMethod === "transfer" ? "checked" : ""}></i> โอนเข้าบัญชี ชื่อบัญชี <u>{form.accountName}</u></span></div>
                      <div className="bank-row"><span>ประเภทบัญชี <u>{form.accountType}</u></span><span>ธนาคาร <u>{form.bank}</u></span><span>สาขา <u>{form.branch}</u></span><span>เลขที่ <u>{form.accountNo}</u></span></div>
                    </>
                  )}

                  {(form.template === "petty" || form.template === "clearance") && (
                    <div className="settlement-line"><span>{form.template === "clearance" ? "เบิกเงินทดรองไป" : "ค่าใช้จ่ายใช้ไป"} <u>{form.template === "clearance" ? (form.advanceAmount ? money(Number(form.advanceAmount)) : "") : (form.expenseAmount ? money(Number(form.expenseAmount)) : "")}</u> บาท</span>{form.template === "clearance" && <span>ค่าใช้จ่ายใช้ไป <u>{form.expenseAmount ? money(Number(form.expenseAmount)) : ""}</u> บาท</span>}<span><i className={form.settlementType === "pay_more" ? "checked" : ""}></i> รับเพิ่ม <u>{form.settlementType === "pay_more" ? money(Number(form.settlementAmount)) : ""}</u> บาท</span><span><i className={form.settlementType === "refund" ? "checked" : ""}></i> จ่ายคืน <u>{form.settlementType === "refund" ? money(Number(form.settlementAmount)) : ""}</u> บาท</span></div>
                  )}

                  <div className="print-note">หมายเหตุ : <span>{form.note}</span></div>
                  <div className="original-signatures">
                    {signatureLabels.map((label, index) => <div key={label}><p>{form.signatures[index]?.image ? <img className="signature-print-image" src={form.signatures[index].image} alt={`ลายเซ็น ${label}`} /> : form.signatures[index]?.name || ""}</p><strong>{label}</strong><small>วันที่ {thaiDate(form.signatures[index]?.date || "")}</small></div>)}
                  </div>
                </div>
                )}
                <div className="print-size-note no-print">ตัวอย่างหน้าพิมพ์ {paperSize === "a5" ? `A5 ${isTravel ? "แนวตั้ง" : "แนวนอน"}` : paperSize === "a4-portrait" ? "A4 แนวตั้ง" : `A4 ${isTravel ? "แนวตั้ง" : "แนวนอน"}`} • พิมพ์แยก 1 ฟอร์มต่อหน้า</div>
              </section>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
