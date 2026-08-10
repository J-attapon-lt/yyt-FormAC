import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import {
  addDoc,
  collection,
  doc,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
} from "firebase/firestore";
import { deleteObject, getDownloadURL, getStorage, ref, uploadBytes } from "firebase/storage";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

for (const [key, value] of Object.entries(firebaseConfig)) {
  if (!value || String(value).startsWith("YOUR_")) {
    throw new Error(`กรุณาตั้งค่า Firebase ในไฟล์ .env: ${key}`);
  }
}

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
export const db = getFirestore(app);
export const storage = getStorage(app);
export const allowedEmail = "attapon.j@ltrthailand.com";

type FormPayload = Record<string, unknown> & {
  id?: string;
  documentNo?: string;
  template?: string;
  requester?: string;
  department?: string;
  date?: string;
};

export async function getForms() {
  const snapshot = await getDocs(query(collection(db, "forms"), orderBy("formDate", "desc"), limit(200)));
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data(), payload: { ...item.data().payload, id: item.id } }));
}

export async function saveFormRecord(form: FormPayload, total: number) {
  const documentNo = String(form.documentNo || "").trim();
  if (!documentNo) throw new Error("กรุณาระบุเลขที่เอกสาร");

  const duplicate = await getDocs(query(collection(db, "forms"), where("documentNo", "==", documentNo), limit(2)));
  if (duplicate.docs.some((item) => item.id !== form.id)) {
    throw new Error("เลขที่เอกสารนี้ถูกใช้งานแล้ว กรุณาเปลี่ยนเลขที่เอกสาร");
  }

  const common = {
    documentNo,
    template: String(form.template || ""),
    requester: String(form.requester || "").trim(),
    department: String(form.department || ""),
    total,
    formDate: String(form.date || ""),
    updatedAt: serverTimestamp(),
  };

  if (form.id) {
    const payload = { ...form, id: form.id };
    await setDoc(doc(db, "forms", form.id), { ...common, payload }, { merge: true });
    return { id: form.id, ...common, payload };
  }

  const payload = { ...form };
  delete payload.id;
  const created = await addDoc(collection(db, "forms"), { ...common, payload, createdAt: serverTimestamp() });
  const savedPayload = { ...payload, id: created.id };
  await setDoc(doc(db, "forms", created.id), { payload: savedPayload }, { merge: true });
  return { id: created.id, ...common, payload: savedPayload };
}

export async function uploadHandoverPhoto(blob: Blob, originalName: string) {
  const key = `handover/${auth.currentUser?.uid || "unknown"}/${crypto.randomUUID()}.webp`;
  const target = ref(storage, key);
  await uploadBytes(target, blob, { contentType: "image/webp", customMetadata: { originalName } });
  return { key, url: await getDownloadURL(target) };
}

export async function deleteHandoverPhoto(key: string) {
  await deleteObject(ref(storage, key));
}
