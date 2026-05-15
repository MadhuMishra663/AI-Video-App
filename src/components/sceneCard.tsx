import { View, Text } from "react-native";

type Props = {
  scene: string;
};

export default function SceneCard({ scene }: Props) {
  return (
    <View className="bg-slate-800 p-4 rounded-xl mb-3">
      <Text className="text-white text-base">🎥 {scene}</Text>
    </View>
  );
}
