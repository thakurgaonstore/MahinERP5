const functions = require("firebase-functions");
const admin = require("firebase-admin");

admin.initializeApp();
const db = admin.firestore();

// Secret API key to prevent unauthorized pushing. Should match the Desktop Sync tool.
const VALID_API_KEY = "SECRET_KEY_PROVIDED_BY_MAHIN_ERP";

/**
 * Webhook Endpoint to receive attendance logs from ZKTeco Sync Tool or Webhook machines.
 * Example URL: https://us-central1-<project-id>.cloudfunctions.net/zkWebhook
 */
exports.zkWebhook = functions.https.onRequest(async (req, res) => {
  // Only allow POST requests
  if (req.method !== "POST") {
    return res.status(405).send("Method Not Allowed");
  }

  try {
    const { schoolId, apiKey, logs } = req.body;

    // Validate request
    if (!schoolId) {
      return res.status(400).send("Missing schoolId");
    }
    if (!logs || !Array.isArray(logs)) {
      return res.status(400).send("Missing or invalid logs array");
    }

    // Check API Key: Valid if it matches master VALID_API_KEY or school's custom machineApiKey
    let isValidKey = (apiKey === VALID_API_KEY);
    if (!isValidKey) {
      const configDoc = await db.collection("schools").doc(schoolId).collection("settings").doc("global").get();
      if (configDoc.exists) {
        const customKey = configDoc.data().machineApiKey;
        if (customKey && apiKey === customKey.trim()) {
          isValidKey = true;
        }
      }
    }

    if (!isValidKey) {
      return res.status(401).send("Unauthorized: Invalid API Key");
    }

    const batch = db.batch();
    const attendanceRef = db.collection("schools").doc(schoolId).collection("attendance");

    let addedCount = 0;

    for (const log of logs) {
      // Create a unique document ID based on userId and timestamp to prevent duplicates
      const docId = `${log.userId}_${log.timestamp.replace(/[:.]/g, "-")}`;
      const docRef = attendanceRef.doc(docId);
      
      batch.set(docRef, {
        userId: log.userId,
        timestamp: log.timestamp,
        punchType: log.punchType || 0, // usually 0 for Check-in, 1 for Check-out
        date: log.timestamp.split("T")[0], // YYYY-MM-DD for easy querying
        createdAt: admin.firestore.FieldValue.serverTimestamp()
      }, { merge: true });
      
      addedCount++;
    }

    // Commit batch write
    if (addedCount > 0) {
      await batch.commit();
    }

    return res.status(200).send({
      success: true,
      message: `Successfully processed ${addedCount} attendance logs for school ${schoolId}.`
    });

  } catch (error) {
    console.error("Webhook Error:", error);
    return res.status(500).send("Internal Server Error");
  }
});
