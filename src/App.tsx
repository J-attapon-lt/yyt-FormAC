import { useEffect, useState } from "react";
import { onAuthStateChanged, signInWithPopup, signOut, type User } from "firebase/auth";
import { allowedEmail, auth, googleProvider } from "./firebase";
import YYTForm from "./YYTForm";

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => onAuthStateChanged(auth, (current) => {
    if (current?.email?.toLowerCase() === allowedEmail) {
      setUser(current);
      setError("");
    } else {
      setUser(null);
      if (current) {
        setError(`บัญชี ${current.email || "นี้"} ไม่มีสิทธิ์เข้าใช้งาน`);
        void signOut(auth);
      }
    }
    setChecking(false);
  }), []);

  async function login() {
    setError("");
    try {
      const result = await signInWithPopup(auth, googleProvider);
      if (result.user.email?.toLowerCase() !== allowedEmail) {
        await signOut(auth);
        setError(`อนุญาตเฉพาะบัญชี ${allowedEmail}`);
      }
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "เข้าสู่ระบบไม่สำเร็จ";
      setError(message.includes("popup-closed") ? "หน้าต่างเข้าสู่ระบบถูกปิดก่อนดำเนินการเสร็จ" : message);
    }
  }

  if (checking) return <div className="login-screen"><div className="login-card">กำลังตรวจสอบสิทธิ์...</div></div>;
  if (!user) return (
    <div className="login-screen">
      <div className="login-card">
        <img src="/logo.png" alt="YYT" />
        <h1>YYT Form</h1>
        <p>ระบบสร้าง จัดเก็บ และพิมพ์แบบฟอร์มออนไลน์</p>
        <button onClick={login}>เข้าสู่ระบบด้วย Google</button>
        <small>บัญชีที่ได้รับอนุญาต: {allowedEmail}</small>
        {error && <div className="login-error">{error}</div>}
      </div>
    </div>
  );

  return <><div className="user-bar no-print"><span>{user.email}</span><button onClick={() => signOut(auth)}>ออกจากระบบ</button></div><YYTForm /></>;
}
