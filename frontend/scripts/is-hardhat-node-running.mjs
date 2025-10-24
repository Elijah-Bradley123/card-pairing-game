import { JsonRpcProvider } from "ethers";

async function isHardhatRunning(url) {
  const provider = new JsonRpcProvider(url);
  try {
    const version = await provider.send("web3_clientVersion", []);
    console.log(version);
    return typeof version === "string" && version.toLowerCase().includes("hardhat");
  } catch {
    return false;
  } finally {
    provider.destroy();
  }
}

isHardhatRunning("http://localhost:8545").then((ok) => {
  if (!ok) {
    console.warn("Hardhat node not running on http://localhost:8545. Start it if you want mock mode.");
  }
});


