import "dotenv/config";
import fs from "fs/promises";
import path from "path";
import { config } from "../src/config.js";
import { atomicWriteFile } from "../src/utils/atomicWrite.js";

/**
 * Rebuilds the posts manifest by scanning for existing markdown files
 * in the content/posts directory and adding them to the manifest.
 */
async function rebuildManifest() {
  console.log("Rebuilding posts manifest...");
  console.log(`Content directory: ${config.paths.contentDir}`);
  console.log(`Public content directory: ${config.paths.publicContentDir}`);
  console.log(`Manifest path: ${config.paths.manifestPath}`);

  try {
    // Ensure directories exist
    await fs.mkdir(config.paths.contentDir, { recursive: true });
    await fs.mkdir(config.paths.publicContentDir, { recursive: true });
    await fs.mkdir(path.dirname(config.paths.manifestPath), { recursive: true });

    // Read existing manifest
    let existingManifest = [];
    try {
      const raw = await fs.readFile(config.paths.manifestPath, "utf8");
      existingManifest = JSON.parse(raw);
      if (!Array.isArray(existingManifest)) {
        existingManifest = [];
      }
      console.log(`Found ${existingManifest.length} existing entries in manifest`);
    } catch {
      console.log("No existing manifest found, creating new one");
    }

    // Scan content directory for markdown files
    let files = [];
    try {
      files = await fs.readdir(config.paths.contentDir);
    } catch (error) {
      console.error(`Error reading content directory: ${error.message}`);
      console.log("Directory might not exist yet. Creating it...");
      await fs.mkdir(config.paths.contentDir, { recursive: true });
      files = [];
    }

    const mdFiles = files.filter(f => f.endsWith('.md'));
    console.log(`Found ${mdFiles.length} markdown files in ${config.paths.contentDir}`);

    // Extract slugs from filenames (remove .md extension)
    const slugs = mdFiles.map(f => f.replace(/\.md$/, '')).filter(s => s.length > 0);

    // Merge with existing manifest (avoid duplicates)
    const allSlugs = Array.from(new Set([...existingManifest, ...slugs])).sort();

    console.log(`Total unique slugs: ${allSlugs.length}`);
    console.log(`New slugs added: ${allSlugs.length - existingManifest.length}`);

    // Write updated manifest
    await atomicWriteFile(
      config.paths.manifestPath,
      JSON.stringify(allSlugs, null, 2) + "\n"
    );

    console.log(`\n✅ Manifest rebuilt successfully!`);
    console.log(`   Manifest now contains ${allSlugs.length} posts`);
    
    if (allSlugs.length > 0) {
      console.log(`\n   Slugs in manifest:`);
      allSlugs.slice(0, 10).forEach(slug => console.log(`   - ${slug}`));
      if (allSlugs.length > 10) {
        console.log(`   ... and ${allSlugs.length - 10} more`);
      }
    }

    // Check if files need to be copied to public directory
    let copiedCount = 0;
    for (const slug of slugs) {
      const sourceFile = path.join(config.paths.contentDir, `${slug}.md`);
      const destFile = path.join(config.paths.publicContentDir, `${slug}.md`);
      
      try {
        await fs.access(destFile);
        // File already exists in public directory
      } catch {
        // File doesn't exist in public directory, copy it
        try {
          const content = await fs.readFile(sourceFile, "utf8");
          await atomicWriteFile(destFile, content);
          copiedCount++;
        } catch (error) {
          console.warn(`Warning: Could not copy ${slug}.md to public directory: ${error.message}`);
        }
      }
    }

    if (copiedCount > 0) {
      console.log(`\n   Copied ${copiedCount} files to public directory`);
    }

    return {
      success: true,
      totalSlugs: allSlugs.length,
      newSlugs: allSlugs.length - existingManifest.length,
      filesFound: mdFiles.length,
      filesCopied: copiedCount
    };

  } catch (error) {
    console.error("Error rebuilding manifest:", error);
    process.exit(1);
  }
}

rebuildManifest().then(result => {
  if (result.success) {
    console.log("\n✅ Done!");
    process.exit(0);
  }
}).catch(error => {
  console.error("Fatal error:", error);
  process.exit(1);
});

