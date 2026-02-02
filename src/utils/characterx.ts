import type { ScorecardInsightsPayload } from "../scorecards/types";

export interface CharacterXResponse {
  editUrl: string;
}

/**
 * Submit scorecard insights to the planner for 90-day plan generation.
 * This seeds the planner with scorecard data and returns an edit URL.
 *
 * @param payload - The scorecard insights payload
 * @returns Promise with editUrl for the generated plan
 */
export const submitScorecardToCharacterX = async (
  payload: ScorecardInsightsPayload,
): Promise<CharacterXResponse> => {
  // Try to call the planner seed endpoint
  try {
    const response = await fetch("/api/planner/seed", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const data = await response.json();

    if (response.ok && data.editUrl) {
      console.log("[Planner] Successfully seeded plan:", data.editUrl);
      return { editUrl: data.editUrl };
    }

    // If planner is not configured (503), fall through to stub
    if (response.status !== 503) {
      console.error("[Planner] Error response:", data);
      throw new Error(data.error || "Failed to seed planner");
    }

    console.log("[Planner] Not configured, using stub response");
  } catch (error) {
    // If it's a real error (not a config issue), throw it
    if (error instanceof Error && !error.message.includes("not configured")) {
      throw error;
    }
    // Fall through to stub response
  }

  // Stub response - only used when planner is not configured
  console.log("[Planner Stub] Planner not configured, returning stub URL");
  console.log("[Planner Stub] Payload:", payload);

  // Simulate network delay
  await new Promise((resolve) => setTimeout(resolve, 1500));

  // Return a stubbed edit URL based on the routeTag
  const stubUrl = `https://characterx.example.com/plan/${payload.routeTag}?session=${Date.now()}`;

  return { editUrl: stubUrl };
};
