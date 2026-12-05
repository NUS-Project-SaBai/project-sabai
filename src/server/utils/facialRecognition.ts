import {
  IndexFacesCommand,
  SearchFacesByImageCommand,
  DeleteFacesCommand,
  RekognitionClient,
  SearchFacesByImageCommandInput,
  SearchFacesByImageCommandOutput,
  Image,
  IndexFacesCommandInput,
  IndexFacesCommandOutput,
  DeleteFacesCommandInput,
} from "@aws-sdk/client-rekognition";
import env from "@/lib/envVariables";
import { traceExternalCall } from "@/server/newRelicTracing";
import { toBytes } from "@/lib/utils/files";

const client: RekognitionClient = new RekognitionClient();

/**
 * Indexes faces in the AWS Collection.
 * @param str Base64 encoded string of an image
 * @returns The FaceId of the faceprint.
 */
export async function generateFaceprint(str: string) {
  const image: Image = toImage(str);
  const input: IndexFacesCommandInput = {
    CollectionId: env.COLLECTION_ID,
    Image: image,
  };

  const command = new IndexFacesCommand(input);

  const results: IndexFacesCommandOutput = await traceExternalCall(
    "AWS/Rekognition/index-faces",
    () => client.send(command),
  );

  // Undefined means the command succeeded but found no face in the image;
  // AWS/SDK failures throw so callers can tell an outage from a bad photo.
  return results.FaceRecords?.[0]?.Face?.FaceId;
}

/**
 * Removes a faceprint from the AWS Collection.
 * @param faceId The FaceId of the faceprint to delete.
 */
export async function deleteFaceprint(faceId: string) {
  const input: DeleteFacesCommandInput = {
    CollectionId: env.COLLECTION_ID,
    FaceIds: [faceId],
  };

  const command = new DeleteFacesCommand(input);

  try {
    await traceExternalCall("AWS/Rekognition/delete-faces", () =>
      client.send(command),
    );
  } catch (err) {
    console.error(err);
  }
}

/**
 * Searches existing faceprints for possible matches.
 * @param str Base64 encoded representation of an image.
 * @returns An array of FaceMatches.
 */
export async function searchFaceprint(str: string) {
  const image: Image = toImage(str);
  const input: SearchFacesByImageCommandInput = {
    CollectionId: env.COLLECTION_ID,
    Image: image,
    // Keep the other attributes as default
  };
  const command = new SearchFacesByImageCommand(input);
  try {
    const results: SearchFacesByImageCommandOutput = await traceExternalCall(
      "AWS/Rekognition/search-faces",
      () => client.send(command),
    );

    return results.FaceMatches;
  } catch (err) {
    // Do not turn an AWS outage into "no match found": searching for a
    // returning patient must fail visibly rather than suggest a duplicate.
    console.error("AWS/Rekognition/search-faces failed", err);
    throw err;
  }
}

/**
 * Helper function to convert a Base64 encoded string to an AWS Rekognition Image.
 * @param str Base64 representation
 * @returns the AWS Rekognition Image of a base64 encoded string.
 */
function toImage(str: string): Image {
  const bytes = toBytes(str);
  return { Bytes: bytes };
}
