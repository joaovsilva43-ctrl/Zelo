import React, { useEffect, useRef } from "react";
import { View } from "react-native";
import MapView, { Marker, Polyline } from "react-native-maps";

import { radius, useTheme } from "@/src/theme";

export function TrackingMap({ data }: { data: any }) {
  const { colors } = useTheme();
  const ref = useRef<MapView>(null);
  const p = data.provider;
  const d = data.destination;
  useEffect(() => {
    ref.current?.fitToCoordinates(
      [
        { latitude: p.lat, longitude: p.lng },
        { latitude: d.lat, longitude: d.lng },
      ],
      { edgePadding: { top: 60, bottom: 60, left: 60, right: 60 }, animated: true },
    );
  }, [p.lat, p.lng, d.lat, d.lng]);
  return (
    <View testID="tracking-map" style={{ flex: 1, borderRadius: radius.lg, overflow: "hidden" }}>
      <MapView ref={ref} style={{ flex: 1 }} initialRegion={{ latitude: (p.lat + d.lat) / 2, longitude: (p.lng + d.lng) / 2, latitudeDelta: 0.12, longitudeDelta: 0.12 }}>
        <Polyline coordinates={[{ latitude: data.origin.lat, longitude: data.origin.lng }, { latitude: d.lat, longitude: d.lng }]} strokeColor={colors.brandPrimary} strokeWidth={4} lineDashPattern={[8, 6]} />
        <Marker coordinate={{ latitude: d.lat, longitude: d.lng }} title="Local do serviço" description={d.address} pinColor={colors.error} />
        <Marker coordinate={{ latitude: p.lat, longitude: p.lng }} title={p.name} pinColor={colors.brandPrimary} />
      </MapView>
    </View>
  );
}
