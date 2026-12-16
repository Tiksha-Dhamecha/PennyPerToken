import { describe, expect, it } from "vitest";
import {
  getEligibleModels,
  getModelById,
  getModelsByTask,
  getQualityEvidence,
} from "@/lib/models";
import type { TaskType, UserQualityRequirement } from "@/types";

describe("Task-Specific Quality Classification", () => {
  it("28. filters models by task suitability", () => {
    const codingModels = getModelsByTask("code_generation");
    const codingIds = codingModels.map((m) => m.id);

    expect(codingIds).toContain("gpt-6.3-astra");
    expect(codingIds).toContain("claude-opus-5-5");
    expect(codingIds).not.toContain("gpt-6-luna");
    expect(codingIds).not.toContain("claude-haiku-5-5");
  });

  it.each<[TaskType, UserQualityRequirement, number]>([
    ["code_generation", "must_stay_frontier", 3],
    ["code_generation", "good_enough", 2],
    ["chat", "cheapest_that_works", 1],
  ])(
    "29. filters eligible models for (%s, %s) to minimum tier %i",
    (taskType, requirement, minTier) => {
      const eligible = getEligibleModels(taskType, requirement);
      expect(eligible.length).toBeGreaterThan(0);

      for (const model of eligible) {
        const profile = model.taskQualityProfiles[taskType];
        expect(profile.suitable).toBe(true);
        expect(profile.qualityTier).toBeGreaterThanOrEqual(minTier);
      }
    }
  );

  it("30. excludes unverified or unsuitable models from automatic recommendations", () => {
    const ragEligible = getEligibleModels("rag_qa", "cheapest_that_works").map(
      (m) => m.id
    );
    expect(ragEligible).not.toContain("ministral-3-3b");
    expect(ragEligible).not.toContain("qwen3.5-9b");

    const agenticEligible = getEligibleModels(
      "agentic_multi_step",
      "cheapest_that_works"
    ).map((m) => m.id);
    expect(agenticEligible).not.toContain("gpt-6-luna");
    expect(agenticEligible).not.toContain("claude-haiku-5-5");
  });

  it("31. keeps commercial tier independent from task-specific quality tier", () => {
    const haiku = getModelById("claude-haiku-5-5");
    expect(haiku?.commercialTier).toBe("economy");
    expect(haiku?.taskQualityProfiles.classification_extraction.qualityTier).toBe(2);
    expect(haiku?.taskQualityProfiles.code_generation.qualityTier).toBe(1);
    expect(haiku?.taskQualityProfiles.code_generation.suitable).toBe(false);
  });

  it("32. requires supporting evidence URLs and rationale for all eligible recommendations", () => {
    const tasks: TaskType[] = [
      "chat",
      "classification_extraction",
      "summarization",
      "code_generation",
      "rag_qa",
      "agentic_multi_step",
    ];

    for (const task of tasks) {
      const eligible = getEligibleModels(task, "cheapest_that_works");
      for (const model of eligible) {
        const evidence = getQualityEvidence(model.id, task);
        expect(evidence).not.toBeNull();
        expect(evidence?.evidenceStatus).not.toBe("unverified");
        expect(evidence?.evidenceUrls.length).toBeGreaterThan(0);
        expect(evidence?.rationale.trim().length).toBeGreaterThan(0);
      }
    }
  });
});
