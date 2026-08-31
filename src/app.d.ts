declare global {
  namespace App {
    interface PageState {
      orbitEntityDialog?: {
        type: "context" | "prompt";
        id: string;
      };
    }
  }
}

export {};
