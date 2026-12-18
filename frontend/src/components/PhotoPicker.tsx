import React, { useState } from "react";
import { Linking, Platform, View } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";

import { api, API_URL, errMsg, getToken } from "@/src/services/api";
import { Me } from "@/src/services/auth";
import { uploadForm } from "@/src/utils/upload";
import { spacing } from "@/src/theme";
import { Avatar } from "./Avatar";
import { Button, Row, Sheet, Txt } from "./ui";
import { useToast } from "./toast";

type Source = "gallery" | "camera";

// Foto de perfil: galeria (padrão) ou câmera, permissão no momento certo, recorte quadrado exibido em círculo,
// compressão e prévia antes de confirmar. Upload para o armazenamento em nuvem via backend.
export function PhotoPicker({ name, path, onChange, recommended }: { name: string; path: string | null; onChange: (me: Me) => void; recommended?: boolean }) {
  const toast = useToast();
  const [explain, setExplain] = useState<Source | null>(null);
  const [blocked, setBlocked] = useState<Source | null>(null);
  const [preview, setPreview] = useState<{ uri: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const ensurePermission = async (src: Source): Promise<boolean> => {
    if (Platform.OS === "web") return true;
    const get = src === "camera" ? ImagePicker.getCameraPermissionsAsync : ImagePicker.getMediaLibraryPermissionsAsync;
    const req = src === "camera" ? ImagePicker.requestCameraPermissionsAsync : ImagePicker.requestMediaLibraryPermissionsAsync;
    let p = await get();
    if (p.granted) return true;
    if (!p.canAskAgain) {
      setBlocked(src);
      return false;
    }
    p = await req();
    if (p.granted) return true;
    if (!p.canAskAgain) setBlocked(src);
    else toast.show("Sem permissão, não conseguimos abrir. Você pode tentar de novo.", "error");
    return false;
  };

  const start = async (src: Source) => {
    setExplain(null);
    if (!(await ensurePermission(src))) return;
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 1 };
    const res = src === "camera" ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (res.canceled || !res.assets?.[0]) return;
    try {
      const ctx = ImageManipulator.manipulate(res.assets[0].uri);
      ctx.resize({ width: 600 });
      const img = await ctx.renderAsync();
      const out = await img.saveAsync({ compress: 0.7, format: SaveFormat.JPEG });
      setPreview({ uri: out.uri });
    } catch {
      setPreview({ uri: res.assets[0].uri });
    }
  };

  const confirm = async () => {
    if (!preview) return;
    setBusy(true);
    try {
      const r = await uploadForm(`${API_URL}/me/photo`, {
        headers: { Authorization: `Bearer ${getToken()}` },
        files: { file: { uri: preview.uri, name: "perfil.jpg", mimeType: "image/jpeg" } },
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data?.detail || "Falha no envio");
      onChange(data);
      setPreview(null);
      toast.show("Foto atualizada!", "success");
    } catch (e) {
      toast.show(errMsg(e), "error");
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      onChange(await api<Me>("/me/photo", { method: "DELETE" }));
      toast.show("Foto removida.");
    } catch (e) {
      toast.show(errMsg(e), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ alignItems: "center", gap: spacing.lg }} testID="photo-picker">
      <Avatar testID="photo-picker-avatar" name={name} path={path} size={120} />
      {recommended && !path ? (
        <Txt variant="caption" color="warning" style={{ textAlign: "center" }}>
          Foto fortemente recomendada: perfis com foto recebem mais contratações.
        </Txt>
      ) : null}
      <View style={{ width: "100%", gap: spacing.sm }}>
        <Button testID="photo-gallery-button" icon="images-outline" title={path ? "Trocar foto" : "Escolher da galeria"} onPress={() => setExplain("gallery")} loading={busy && !preview} />
        <Row>
          <Button testID="photo-camera-button" variant="secondary" icon="camera-outline" title="Tirar foto" onPress={() => setExplain("camera")} style={{ flex: 1 }} />
          {path ? <Button testID="photo-remove-button" variant="outline" icon="trash-outline" title="Remover" onPress={remove} style={{ flex: 1 }} /> : null}
        </Row>
      </View>

      <Sheet testID="photo-permission-sheet" visible={!!explain} onClose={() => setExplain(null)} title={explain === "camera" ? "Usar a câmera" : "Acessar suas fotos"}>
        <Txt>
          {explain === "camera"
            ? "Vamos abrir a câmera só para você tirar sua foto de perfil. Nada é gravado sem sua confirmação."
            : "Vamos abrir sua galeria para você escolher a foto que quiser. Só a foto escolhida é enviada."}
        </Txt>
        <Button testID="photo-permission-continue" title="Continuar" onPress={() => explain && start(explain)} />
        <Button variant="ghost" title="Agora não" onPress={() => setExplain(null)} />
      </Sheet>

      <Sheet testID="photo-blocked-sheet" visible={!!blocked} onClose={() => setBlocked(null)} title="Permissão desativada">
        <Txt>Para escolher sua foto, libere o acesso {blocked === "camera" ? "à câmera" : "às fotos"} nas configurações do celular.</Txt>
        <Button testID="open-settings-button" icon="settings-outline" title="Abrir configurações" onPress={() => { setBlocked(null); Linking.openSettings(); }} />
        <Button variant="ghost" title="Fechar" onPress={() => setBlocked(null)} />
      </Sheet>

      <Sheet testID="photo-preview-sheet" visible={!!preview} onClose={() => setPreview(null)} title="Ficou boa?">
        <View style={{ alignItems: "center" }}>
          <Avatar uri={preview?.uri} size={200} />
        </View>
        <Button testID="photo-confirm-button" title="Usar esta foto" icon="checkmark" loading={busy} onPress={confirm} />
        <Button variant="ghost" title="Escolher outra" onPress={() => setPreview(null)} />
      </Sheet>
    </View>
  );
}
