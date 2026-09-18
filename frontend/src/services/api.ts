const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export async function getHealth(): Promise<{ status: string }> {
  const res = await fetch(`${API_URL}/health`);
  if (!res.ok) throw new Error("Health check failed");
  return res.json();
}

export type TriagePrediction = {
  esiLevel: number;
  confidence: number;
};

export type SubmitIntakeResponse = {
  success: boolean;
  message: string;
  prediction?: TriagePrediction;
};

// Mock API for Patient Intake Submission
export async function submitPatientIntake(data: unknown): Promise<SubmitIntakeResponse> {
  // Simulate network delay
  await new Promise(resolve => setTimeout(resolve, 1500));

  console.log("Mock API received patient intake data:", data);

  return {
    success: true,
    message: "Dữ liệu intake đã được gửi thành công",
    prediction: {
      esiLevel: Math.floor(Math.random() * 5) + 1, // Random ESI 1-5 for mock
      confidence: 0.75 + Math.random() * 0.2, // Random 75% - 95%
    }
  };
}
