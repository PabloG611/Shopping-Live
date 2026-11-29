import { Navigate, Route, Routes } from "react-router-dom";
import { useSesion } from "./sesion";
import { Acceso } from "./pages/Acceso";
import { Sala } from "./pages/Sala";
import { Panel } from "./pages/Panel";
import { Estudio } from "./pages/Estudio";
import { Transmitir } from "./pages/Transmitir";

// Dónde aterriza cada rol después de entrar.
export function inicioPara(rol: string): string {
  if (rol === "vendedor") return "/estudio";
  if (rol === "admin") return "/panel";
  return "/sala";
}

function Protegida({ roles, children }: { roles?: string[]; children: React.ReactNode }) {
  const { usuario } = useSesion();
  if (!usuario) return <Navigate to="/acceso" replace />;
  if (roles && !roles.includes(usuario.rol_principal)) return <Navigate to={inicioPara(usuario.rol_principal)} replace />;
  return <>{children}</>;
}

export function App() {
  return (
    <Routes>
      <Route path="/acceso" element={<Acceso />} />
      <Route path="/sala" element={<Protegida roles={["comprador", "admin"]}><Sala /></Protegida>} />
      <Route path="/estudio" element={<Protegida roles={["vendedor"]}><Estudio /></Protegida>} />
      <Route path="/transmitir" element={<Protegida roles={["vendedor"]}><Transmitir /></Protegida>} />
      <Route path="/panel" element={<Protegida roles={["admin"]}><Panel /></Protegida>} />
      <Route path="*" element={<Navigate to="/acceso" replace />} />
    </Routes>
  );
}
