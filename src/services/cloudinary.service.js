
/**
 * Cloudinary Storage Service
 * Similar structure to Backblaze B2 service
 */

import { v2 as cloudinary } from "cloudinary";
import streamifier from "streamifier";

// Configure Cloudinary
cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
});

/**
 * Upload buffer to Cloudinary
 * @param {Buffer} fileBuffer
 * @param {string} fileName (e.g. qrcodes/abc123.png)
 * @param {string} contentType
 * @returns {string} public URL
 */
async function uploadToCloudinary(fileBuffer, fileName, folder) {
    return new Promise((resolve, reject) => {
        const uploadStream = cloudinary.uploader.upload_stream(
            {
                public_id: fileName, // acts like path
                resource_type: "auto", // auto detect image/pdf/video
                folder: folder, // optional if you want folder separation
            },
            (error, result) => {
                if (error) {
                    return reject(new Error(`Cloudinary upload failed: ${error.message}`));
                }
                resolve(result.secure_url); // HTTPS URL
            }
        );

        streamifier.createReadStream(fileBuffer).pipe(uploadStream);
    });
}

/**
 * Delete file from Cloudinary
 * @param {string} fileName (same public_id used during upload)
 */
async function deleteFromCloudinary(fileName) {
    try {
        await cloudinary.uploader.destroy(fileName, {
            resource_type: "auto",
        });
    } catch (err) {
        console.error("Cloudinary delete error:", err.message);
    }
}

/**
 * Upload a local file as a Cloudinary raw asset (zip/gz/archives).
 * @param {string} filePath
 * @param {string} publicId  e.g. reviewqr-2026-11-28 (folder applied separately)
 * @param {string} folder
 * @returns {Promise<{ url: string, publicId: string, bytes: number }>}
 */
async function uploadRawFile(filePath, publicId, folder) {
    const result = await cloudinary.uploader.upload(filePath, {
        resource_type: "raw",
        folder,
        public_id: publicId,
        overwrite: true,
        invalidate: true,
    });
    return {
        url: result.secure_url,
        publicId: result.public_id,
        bytes: result.bytes,
    };
}

/**
 * List raw uploads under a folder prefix.
 * @param {string} folderPrefix  e.g. "db-backups/"
 */
async function listRawFolder(folderPrefix) {
    const resources = [];
    let nextCursor;
    do {
        const page = await cloudinary.api.resources({
            type: "upload",
            resource_type: "raw",
            prefix: folderPrefix.endsWith("/") ? folderPrefix : `${folderPrefix}/`,
            max_results: 100,
            next_cursor: nextCursor,
        });
        resources.push(...(page.resources || []));
        nextCursor = page.next_cursor;
    } while (nextCursor);
    return resources;
}

/**
 * Delete a raw Cloudinary asset by public_id.
 * @param {string} publicId
 */
async function deleteRawFromCloudinary(publicId) {
    await cloudinary.uploader.destroy(publicId, { resource_type: "raw" });
}

export {
    uploadToCloudinary,
    deleteFromCloudinary,
    uploadRawFile,
    listRawFolder,
    deleteRawFromCloudinary,
};