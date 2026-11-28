import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import type { Usuario } from "./api";

// Sesión en memoria: se pierde al recargar, a propósito (no guardamos tokens en Web Storage).
interface Sesion {
  usuario: Usuario | null;
  token: string | null;
  iniciar: (usuario: Usuario, token: string) => void;
  cerrar: () => void;
}

const SesionContext = createContext<Sesion | null>(null);

export function SesionProvider({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [token, setToken] = useState<string | null>(null);

  const iniciar = useCallback((u: Usuario, t: string) => {
    setUsuario(u);
    setToken(t);
  }, []);
  const cerrar = useCallback(() => {
    setUsuario(null);
    setToken(null);
  }, []);

  const valor = useMemo(() => ({ usuario, token, iniciar, cerrar }), [usuario, token, iniciar, cerrar]);
  return <SesionContext.Provider value={valor}>{children}</SesionContext.Provider>;
}

export function useSesion(): Sesion {
  const ctx = useContext(SesionContext);
  if (!ctx) throw new Error("useSesion debe usarse dentro de SesionProvider");
  return ctx;
}
