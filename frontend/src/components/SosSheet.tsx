import { useState } from "react";

import { useToast } from "./toast";
import { Button, Sheet, Txt } from "./ui";
import { api, errMsg } from "@/src/services/api";
import { useAuth } from "@/src/services/auth";

// SOS SIMULADO: avisa o contato cadastrado e o suporte Zelo.
export function SosSheet({ visible, onClose, bookingId }: { visible: boolean; onClose: () => void; bookingId: string }) {
  const toast = useToast();
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  const fire = async () => {
    setBusy(true);
    try {
      const r = await api(`/bookings/${bookingId}/sos`, { method: "POST" });
      toast.show(r.message, "success");
      onClose();
    } catch (e) {
      toast.show(errMsg(e), "error");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet testID="sos-sheet" visible={visible} onClose={onClose} title="Acionar SOS?">
      <Txt>Vamos avisar o suporte Zelo{user?.sos_contact?.name ? ` e ${user.sos_contact.name} (${user.sos_contact.phone})` : ""} com os dados deste serviço.</Txt>
      {!user?.sos_contact?.name ? <Txt variant="caption" color="warning">Dica: cadastre um contato de emergência em Perfil › Editar perfil.</Txt> : null}
      <Txt variant="caption">Em perigo imediato, ligue 190.</Txt>
      <Button testID="sos-confirm-button" variant="danger" icon="warning" title="Enviar alerta agora" loading={busy} onPress={fire} />
      <Button variant="ghost" title="Cancelar" onPress={onClose} />
    </Sheet>
  );
}
