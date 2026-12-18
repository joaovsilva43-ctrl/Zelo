import { useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { FlatList, Platform, Pressable, TextInput, View } from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useToast } from "@/src/components/toast";
import { Avatar } from "@/src/components/Avatar";
import { EmptyState, ErrorState, Header, Icon, ListSkeleton, Txt } from "@/src/components/ui";
import { api, errMsg } from "@/src/services/api";
import { useAuth } from "@/src/services/auth";
import { timeBR } from "@/src/services/format";
import { useApi } from "@/src/services/hooks";
import { fonts, radius, spacing, useTheme } from "@/src/theme";

export default function Chat() {
  const { bookingId } = useLocalSearchParams<{ bookingId: string }>();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const toast = useToast();
  const { user } = useAuth();
  const booking = useApi<any>(`/bookings/${bookingId}`);
  const [awaiting, setAwaiting] = useState(false);
  const q = useApi<any[]>(`/bookings/${bookingId}/messages`, { refetchInterval: awaiting ? 1000 : 3000 });
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [typing, setTyping] = useState(false);
  const list = useRef<FlatList>(null);
  const isClient = booking.data && user?.id === booking.data.client_id;
  const other = booking.data ? (isClient ? booking.data.provider_name : booking.data.client_name) : "";
  const last = q.data?.[q.data.length - 1];

  // Resposta automática (prestadores de demonstração): "digitando..." após 2-3s, depois a resposta.
  useEffect(() => {
    if (!awaiting) return;
    if (last && last.sender_id !== user?.id) {
      setAwaiting(false);
      setTyping(false);
      return;
    }
    const t1 = setTimeout(() => setTyping(true), 2200);
    const t2 = setTimeout(() => { setAwaiting(false); setTyping(false); }, 12000);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [awaiting, last, user?.id]);

  useEffect(() => {
    if (q.data?.length || typing) setTimeout(() => list.current?.scrollToEnd({ animated: true }), 50);
  }, [q.data?.length, typing]);

  const send = async () => {
    const t = text.trim();
    if (!t) return;
    setSending(true);
    try {
      await api(`/bookings/${bookingId}/messages`, { body: { text: t } });
      setText("");
      await q.refetch();
      if (isClient && booking.data?.auto_reply) setAwaiting(true);
    } catch (e) {
      toast.show(errMsg(e), "error");
    } finally {
      setSending(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <Header
        title={other || "Chat"}
        subtitle={typing ? "digitando..." : "Converse por aqui: fica tudo registrado"}
        right={booking.data ? <Avatar testID="chat-header-avatar" name={other} path={isClient ? booking.data.provider_photo : booking.data.client_photo} size={40} /> : undefined}
      />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "translate-with-padding"} style={{ flex: 1 }}>
        {q.isLoading ? (
          <ListSkeleton rows={3} />
        ) : q.isError ? (
          <ErrorState message={(q.error as Error).message} onRetry={q.refetch} />
        ) : (
          <FlatList
            ref={list}
            testID="chat-messages"
            data={q.data}
            keyExtractor={(m) => m.id}
            contentContainerStyle={{ padding: spacing.lg, gap: spacing.sm, flexGrow: 1 }}
            ListEmptyComponent={<EmptyState icon="chatbubble-ellipses-outline" title="Diga olá!" text="Combine detalhes do serviço. Evite passar dados bancários." />}
            ListFooterComponent={
              typing ? (
                <View testID="chat-typing-indicator" style={{ alignSelf: "flex-start", backgroundColor: colors.surfaceSecondary, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderRadius: radius.md, borderBottomLeftRadius: 4, marginTop: spacing.sm }}>
                  <Txt variant="caption">{other.split(" ")[0]} está digitando...</Txt>
                </View>
              ) : undefined
            }
            renderItem={({ item: m }) => {
              const mine = m.sender_id === user?.id;
              return (
                <View testID={`message-${m.id}`} style={{ alignSelf: mine ? "flex-end" : "flex-start", maxWidth: "80%", backgroundColor: mine ? colors.brandPrimary : colors.surfaceSecondary, padding: spacing.md, borderRadius: radius.md, borderBottomRightRadius: mine ? 4 : radius.md, borderBottomLeftRadius: mine ? radius.md : 4 }}>
                  <Txt style={{ color: mine ? colors.onBrandPrimary : colors.onSurface }}>{m.text}</Txt>
                  <Txt variant="caption" style={{ color: mine ? colors.onBrandPrimary : colors.muted, opacity: 0.8, alignSelf: "flex-end", fontSize: 11 }}>{timeBR(m.created_at)}</Txt>
                </View>
              );
            }}
          />
        )}
        <View style={{ flexDirection: "row", gap: spacing.sm, padding: spacing.md, paddingBottom: insets.bottom + spacing.md, borderTopWidth: 1, borderTopColor: colors.divider, backgroundColor: colors.surface, alignItems: "flex-end" }}>
          <TextInput
            testID="chat-input"
            value={text}
            onChangeText={setText}
            placeholder="Escreva uma mensagem"
            placeholderTextColor={colors.muted}
            multiline
            maxLength={1000}
            style={{ flex: 1, minHeight: 48, maxHeight: 120, borderRadius: radius.lg, backgroundColor: colors.surfaceSecondary, paddingHorizontal: spacing.lg, paddingTop: 13, paddingBottom: 13, fontFamily: fonts.regular, fontSize: 16, color: colors.onSurface }}
          />
          <Pressable testID="chat-send-button" onPress={send} disabled={sending || !text.trim()} style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: text.trim() ? colors.brandPrimary : colors.surfaceTertiary, alignItems: "center", justifyContent: "center" }}>
            <Icon name="send" size={20} color={text.trim() ? colors.onBrandPrimary : colors.muted} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}
