const encoder = new TextEncoder();

type TweetsodiumModule = {
  seal: (message: Uint8Array, publicKey: Uint8Array) => Uint8Array;
};

async function loadTweetsodium(): Promise<TweetsodiumModule> {
  const importedModule = (await import("tweetsodium")) as Partial<TweetsodiumModule> & {
    default?: Partial<TweetsodiumModule>;
  };

  const seal = importedModule.seal ?? importedModule.default?.seal;

  if (!seal) {
    throw new Error("tweetsodium did not expose the seal() helper needed for GitHub secrets.");
  }

  return { seal };
}

export async function encryptGithubSecret(publicKeyBase64: string, secretValue: string) {
  const publicKey = Buffer.from(publicKeyBase64, "base64");

  if (publicKey.byteLength === 0) {
    throw new Error("GitHub repo public key was empty or not valid base64.");
  }

  const tweetsodium = await loadTweetsodium();
  const encryptedSecret = tweetsodium.seal(encoder.encode(secretValue), publicKey);

  return Buffer.from(encryptedSecret).toString("base64");
}
