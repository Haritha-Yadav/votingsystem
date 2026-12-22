/**
 * Hardhat Deployment Script for SecureVoting.sol
 *
 * Usage:
 *   npx hardhat run scripts/deploy.ts --network localhost
 */
async function main() {
  // Dynamically resolved when executed via Hardhat runtime environment
  const { ethers } = await import("hardhat" as string);
  const [deployer] = await ethers.getSigners();
  console.log("Deploying SecureVoting contract with account:", deployer.address);

  const SecureVoting = await ethers.getContractFactory("SecureVoting");
  const contract = await SecureVoting.deploy();
  await contract.waitForDeployment();

  const address = await contract.getAddress();
  console.log("SecureVoting deployed successfully at:", address);

  // Create initial sample election
  const now = Math.floor(Date.now() / 1000);
  const oneWeek = 7 * 24 * 60 * 60;
  const tx = await contract.createElection(
    "2026 University & Civic Council General Election",
    "Annual leadership election secured by privacy-separated blockchain commitments.",
    now,
    now + oneWeek
  );
  await tx.wait();
  console.log("Sample election initialized (ID: 1).");
}

main().catch((err) => {
  console.error("Deployment failed:", err);
  process.exitCode = 1;
});
