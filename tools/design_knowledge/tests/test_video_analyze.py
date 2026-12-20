import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

from tools.design_knowledge.video_analyze import analyze_video


class TestVideoAnalyze(unittest.TestCase):
    def test_missing_ffmpeg_returns_unverified_with_template(self):
        with tempfile.TemporaryDirectory() as tmp:
            fake_video = Path(tmp) / "clip.mp4"
            fake_video.write_bytes(b"not-a-real-video")
            result = analyze_video(
                {
                    "videoPath": str(fake_video),
                    "ffmpegPath": "/nonexistent/ffmpeg",
                    "ffprobePath": "/nonexistent/ffprobe",
                }
            )
            self.assertEqual(result["status"], "UNVERIFIED")
            self.assertFalse(result["toolAvailability"]["ffmpeg"])
            self.assertFalse(result["toolAvailability"]["ffprobe"])
            self.assertEqual(result["frames"], [])
            self.assertIn("analysisTemplate", result)
            self.assertIn("scroll trigger", " ".join(result["limitations"]).lower())

    def test_real_video_fixture_detects_scene_changes_and_extracts_frames(self):
        ffmpeg = shutil.which("ffmpeg")
        ffprobe = shutil.which("ffprobe")
        if not ffmpeg or not ffprobe:
            self.skipTest("ffmpeg/ffprobe not installed")

        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            video = tmp_path / "transitions.mp4"
            frames_dir = tmp_path / "frames"
            # Generate a 3-second clip with 3 hard color/scene cuts (0s, 1s, 2s).
            cmd = [
                ffmpeg,
                "-hide_banner",
                "-loglevel",
                "error",
                "-f",
                "lavfi",
                "-i",
                "color=c=0x111827:s=320x180:d=1",
                "-f",
                "lavfi",
                "-i",
                "color=c=0xe5d2b5:s=320x180:d=1",
                "-f",
                "lavfi",
                "-i",
                "color=c=0x2d5f6b:s=320x180:d=1",
                "-filter_complex",
                "[0:v][1:v][2:v]concat=n=3:v=1:a=0[out]",
                "-map",
                "[out]",
                "-c:v",
                "libx264",
                "-pix_fmt",
                "yuv420p",
                "-y",
                str(video),
            ]
            proc = subprocess.run(cmd, capture_output=True, text=True, check=False)
            self.assertEqual(proc.returncode, 0, proc.stderr)

            result = analyze_video(
                {
                    "videoPath": str(video),
                    "outDir": str(frames_dir),
                    "maxFrames": 6,
                    "sceneThreshold": 0.25,
                }
            )
            self.assertEqual(result["status"], "READY_FOR_INSPECTION")
            self.assertTrue(result["toolAvailability"]["ffmpeg"])
            self.assertGreaterEqual(len(result["sceneChangesSec"]), 2)
            self.assertGreaterEqual(len(result["frames"]), 3)
            for frame in result["frames"]:
                self.assertTrue(Path(frame["path"]).is_file())
            self.assertEqual(result["metadata"]["width"], 320)
            self.assertEqual(result["metadata"]["height"], 180)
            self.assertAlmostEqual(result["metadata"]["durationSec"], 3.0, delta=0.2)


if __name__ == "__main__":
    unittest.main()
