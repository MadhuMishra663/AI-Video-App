import { useState, useRef } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
  Alert,
  StyleSheet,
  StatusBar,
  Animated,
} from "react-native";
import { Video, ResizeMode } from "expo-av";

const API_URL = process.env.EXPO_PUBLIC_API_URL;

// ✅ FIX: Scene is now object (NOT string)
interface Scene {
  text: string;
  imagePrompt: string;
  narration: string;
}

// Each generated video entry
interface VideoEntry {
  id: string;
  videoUrl: string;
  scenes: Scene[]; // ✅ FIXED
  story: string;
  createdAt: string;
}

// Progress steps
const STEPS = [
  "📖 Reading your story...",
  "🧠 Breaking into scenes...",
  "🎬 Generating Clip 1 of 3... (this takes ~60s)",
  "🎬 Generating Clip 2 of 3... (this takes ~60s)",
  "🎬 Generating Clip 3 of 3... (this takes ~60s)",
  "🔗 Merging clips into final video...",
  "✅ Almost done!",
];

export default function App() {
  const [story, setStory] = useState("");
  const [loading, setLoading] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [videos, setVideos] = useState<VideoEntry[]>([]);
  const [activeVideoId, setActiveVideoId] = useState<string | null>(null);

  const stepTimer = useRef<any>(null);
  const pulseAnim = useRef(new Animated.Value(1)).current;

  const startPulse = () => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.3,
          duration: 600,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 600,
          useNativeDriver: true,
        }),
      ])
    ).start();
  };

  const stopPulse = () => {
    pulseAnim.stopAnimation();
    pulseAnim.setValue(1);
  };

  const startProgressSteps = () => {
    setStepIndex(0);
    const delays = [2000, 5000, 5000, 65000, 65000, 65000, 5000];
    let current = 0;

    const advance = () => {
      if (current >= STEPS.length - 1) return;
      current++;
      setStepIndex(current);
      stepTimer.current = setTimeout(advance, delays[current]);
    };

    stepTimer.current = setTimeout(advance, delays[0]);
  };

  const stopProgressSteps = () => {
    if (stepTimer.current) clearTimeout(stepTimer.current);
    stepTimer.current = null;
  };

  const generate = async () => {
    if (!story.trim()) {
      Alert.alert("Write a story first!", "Type something in the box above.");
      return;
    }

    setLoading(true);
    startPulse();
    startProgressSteps();

    try {
      const res = await fetch(`${API_URL}/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ story: story.trim() }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.error || "Generation failed");
      }

      const entry: VideoEntry = {
        id: Date.now().toString(), // ✅ safer than undefined timestamp
        videoUrl: data.videoUrl,
        scenes: data.scenes || [],
        story: story.trim(),
        createdAt: new Date().toLocaleTimeString(),
      };

      setVideos((prev) => [entry, ...prev]);
      setActiveVideoId(entry.id);
      setStory("");
    } catch (err: any) {
      console.error("Generate error:", err);
      Alert.alert(
        "Generation Failed ❌",
        err.message || "Something went wrong. Please try again."
      );
    } finally {
      stopProgressSteps();
      stopPulse();
      setStepIndex(STEPS.length - 1);
      setLoading(false);
    }
  };

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor="#09090f" />

      {/* HEADER */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>🎬 AI Reel Studio</Text>
        <Text style={styles.headerSub}>
          Type a story → get a real moving video
        </Text>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* INPUT */}
        <View style={styles.card}>
          <Text style={styles.label}>✍️ Your Story</Text>
          <TextInput
            value={story}
            onChangeText={setStory}
            placeholder="e.g. A boy walks through a forest..."
            placeholderTextColor="#555"
            multiline
            editable={!loading}
            style={[styles.input, loading && styles.inputDisabled]}
          />

          <TouchableOpacity
            onPress={generate}
            disabled={loading}
            style={[styles.btn, loading && styles.btnDisabled]}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.btnText}>✨ Generate Video</Text>
            )}
          </TouchableOpacity>
        </View>

        {/* PROGRESS */}
        {loading && (
          <View style={styles.progressCard}>
            <Animated.View
              style={[styles.progressDot, { transform: [{ scale: pulseAnim }] }]}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.progressText}>{STEPS[stepIndex]}</Text>
              <Text style={styles.progressHint}>
                ⏱ AI video generation takes 2–4 minutes...
              </Text>
            </View>
          </View>
        )}

        {/* VIDEOS */}
        {videos.length > 0 && (
          <View style={styles.historySection}>
            <Text style={styles.historyTitle}>
              🎞 Your Videos ({videos.length})
            </Text>

            {videos.map((entry) => (
              <View key={entry.id} style={styles.videoCard}>
                <Text style={styles.videoStory} numberOfLines={2}>
                  📖 {entry.story}
                </Text>

                <Text style={styles.videoTime}>
                  Generated at {entry.createdAt}
                </Text>

                {/* ✅ FIXED SCENES RENDER */}
                {entry.scenes.length > 0 && (
                  <View style={styles.scenesBox}>
                    {entry.scenes.map((scene, i) => (
                      <Text
                        key={scene.text + i} // ✅ FIXED KEY
                        style={styles.sceneText}
                      >
                        {i + 1}. {scene.text} {/* ✅ FIX */}
                      </Text>
                    ))}
                  </View>
                )}

                <TouchableOpacity
                  style={styles.watchBtn}
                  onPress={() =>
                    setActiveVideoId(
                      activeVideoId === entry.id ? null : entry.id
                    )
                  }
                >
                  <Text style={styles.watchBtnText}>
                    {activeVideoId === entry.id
                      ? "⬆ Hide Video"
                      : "▶ Watch Video"}
                  </Text>
                </TouchableOpacity>

                {activeVideoId === entry.id && (
                  <Video
                    source={{ uri: entry.videoUrl }}
                    style={styles.videoPlayer}
                    useNativeControls
                    resizeMode={ResizeMode.CONTAIN}
                    shouldPlay
                    isLooping
                  />
                )}
              </View>
            ))}
          </View>
        )}

        {!loading && videos.length === 0 && (
          <View style={styles.emptyState}>
            <Text style={styles.emptyIcon}>🎥</Text>
            <Text style={styles.emptyText}>
              No videos yet.{"\n"}Write a story above!
            </Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#09090f",
  },

  header: {
    paddingTop: 56,
    paddingBottom: 16,
    paddingHorizontal: 20,
    backgroundColor: "#0f0f1a",
    borderBottomWidth: 1,
    borderBottomColor: "#1e1e30",
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: "800",
    color: "#fff",
  },
  headerSub: {
    fontSize: 13,
    color: "#888",
    marginTop: 2,
  },

  scroll: { flex: 1 },
  scrollContent: { padding: 16, paddingBottom: 60 },

  card: {
    backgroundColor: "#12121f",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "#1e1e30",
    marginBottom: 14,
  },

  label: {
    color: "#aaa",
    fontSize: 13,
    marginBottom: 8,
  },

  input: {
    backgroundColor: "#0a0a14",
    color: "#fff",
    padding: 14,
    borderRadius: 12,
    height: 130,
  },

  inputDisabled: {
    opacity: 0.5,
  },

  btn: {
    marginTop: 14,
    backgroundColor: "#7c3aed",
    paddingVertical: 15,
    borderRadius: 12,
    alignItems: "center",
  },

  btnDisabled: {
    backgroundColor: "#3d1f78",
  },

  btnText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
  },

  progressCard: {
    flexDirection: "row",
    backgroundColor: "#0e1a0e",
    borderRadius: 14,
    padding: 16,
    marginBottom: 14,
  },

  progressDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: "#22c55e",
    marginTop: 3,
  },

  progressText: {
    color: "#22c55e",
    fontSize: 15,
  },

  progressHint: {
    color: "#4a7a4a",
    fontSize: 12,
  },

  historySection: { marginTop: 4 },

  historyTitle: {
    color: "#ccc",
    fontSize: 16,
    marginBottom: 12,
  },

  videoCard: {
    backgroundColor: "#12121f",
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
  },

  videoStory: {
    color: "#fff",
    fontSize: 14,
  },

  videoTime: {
    color: "#555",
    fontSize: 11,
    marginTop: 4,
    marginBottom: 10,
  },

  scenesBox: {
    backgroundColor: "#0a0a14",
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
  },

  sceneText: {
    color: "#888",
    fontSize: 12,
  },

  watchBtn: {
    backgroundColor: "#1e1e35",
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: "center",
  },

  watchBtnText: {
    color: "#a78bfa",
    fontWeight: "700",
  },

  videoPlayer: {
    width: "100%",
    height: 420,
    borderRadius: 12,
    marginTop: 12,
    backgroundColor: "#000",
  },

  emptyState: {
    alignItems: "center",
    paddingVertical: 60,
  },

  emptyIcon: {
    fontSize: 56,
    marginBottom: 16,
  },

  emptyText: {
    color: "#444",
    textAlign: "center",
  },
});