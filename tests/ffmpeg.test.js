import { describe, expect, it } from "vitest";
import { generateFfmpegCommand } from "../bin/release-cinema.mjs";

describe("ffmpeg command generation", () => {
	it("generates correct command for integer slide seconds", () => {
		const cmd = generateFfmpegCommand("assets", 3, 30, "assets/trailer.mp4");
		expect(cmd).toBe(
			"ffmpeg -y -framerate 1/3 -pattern_type glob -i 'assets/frame_*.png' -vf \"fps=30,pad=ceil(iw/2)*2:ceil(ih/2)*2\" -r 30 -pix_fmt yuv420p 'assets/trailer.mp4'",
		);
	});

	it("generates correct command for float slide seconds", () => {
		const cmd = generateFfmpegCommand("out", 0.5, 60, "out/video.mp4");
		expect(cmd).toBe(
			"ffmpeg -y -framerate 2.000000 -pattern_type glob -i 'out/frame_*.png' -vf \"fps=60,pad=ceil(iw/2)*2:ceil(ih/2)*2\" -r 60 -pix_fmt yuv420p 'out/video.mp4'",
		);
	});
});
