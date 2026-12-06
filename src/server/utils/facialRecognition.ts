import {
  IndexFacesCommand,
  SearchFacesByImageCommand,
  DeleteFacesCommand,
  RekognitionClient,
  Image,
} from "@aws-sdk/client-rekognition";
import env from "@/lib/envVariables";
import { traceExternalCall } from "@/server/newRelicTracing";
import { toBytes } from "@/lib/utils/files";

const client = new RekognitionClient();

function toImage(base64Image: string): Image {
  return { Bytes: toBytes(base64Image) };
}

/**
 * Indexes the face in a base64 image into the collection and returns its
 * FaceId, or undefined when no face was found. AWS failures throw, so callers
 * can tell an outage from a bad photo.
 */
export async function generateFaceprint(base64Image: string) {
  const command = new IndexFacesCommand({
    CollectionId: env.COLLECTION_ID,
    Image: toImage(base64Image),
  });

  const results = await traceExternalCall("AWS/Rekognition/index-faces", () =>
    client.send(command),
  );

  return results.FaceRecords?.[0]?.Face?.FaceId;
}

/** Removes a faceprint from the collection. Failures are only logged. */
export async function deleteFaceprint(faceId: string) {
  const command = new DeleteFacesCommand({
    CollectionId: env.COLLECTION_ID,
    FaceIds: [faceId],
  });

  try {
    await traceExternalCall("AWS/Rekognition/delete-faces", () =>
      client.send(command),
    );
  } catch (err) {
    console.error(err);
  }
}

/** Searches the collection for faces matching a base64 image. */
export async function searchFaceprint(base64Image: string) {
  const command = new SearchFacesByImageCommand({
    CollectionId: env.COLLECTION_ID,
    Image: toImage(base64Image),
  });

  try {
    const results = await traceExternalCall(
      "AWS/Rekognition/search-faces",
      () => client.send(command),
    );

    return results.FaceMatches;
  } catch (err) {
    // Rethrow: an AWS outage must not look like "no match", which would push
    // staff toward registering a duplicate patient.
    console.error("AWS/Rekognition/search-faces failed", err);
    throw err;
  }
}
