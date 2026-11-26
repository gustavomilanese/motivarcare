/** Copy corto de la fila de sesiones (mock: “del paquete de 4 con Valeria”). */
export function pro2PackageCaption(input: {
  packageSize: number;
  available: number;
  givenName: string;
  language: "es" | "en" | "pt";
}): string {
  const packSize = input.packageSize > 0 ? input.packageSize : Math.max(input.available, 0);
  if (!packSize) return "";
  const given = input.givenName.trim();
  if (input.language === "en") {
    return given ? `from the pack of ${packSize} with ${given}` : `from the pack of ${packSize}`;
  }
  if (input.language === "pt") {
    return given ? `do pacote de ${packSize} com ${given}` : `do pacote de ${packSize}`;
  }
  return given ? `del paquete de ${packSize} con ${given}` : `del paquete de ${packSize}`;
}

/**
 * “Contanos cómo te va” solo cuando se usó ≥ 75% del paquete
 * (tomadas + reservadas = packageSize − available).
 */
export function shouldShowPro2ShareHowGoing(input: {
  packageSize: number;
  available: number;
}): boolean {
  const packSize = input.packageSize > 0 ? input.packageSize : 0;
  if (packSize <= 0) return false;
  const used = Math.max(0, packSize - Math.max(0, input.available));
  return used / packSize >= 0.75;
}
