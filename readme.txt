=== Reinvent Rename & Replace Media ===
Contributors: reinventwp
Tags: rename images, replace image, rename media, image seo, media library
Requires at least: 6.2
Tested up to: 7.1
Requires PHP: 7.4
Stable tag: 1.0.1
Version: 1.0.1
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Rename images and replace media files without breaking links. Updates links everywhere, keeps old URLs working and lets you undo.

== Description ==

Your Media Library is full of names like `IMG_4521.jpg`, `DSC_0042.jpg` and `Screenshot-2024-…png`. Search engines read file names, and so do people. **Reinvent Rename & Replace Media** finds those names, suggests better ones and renames them safely.

**Rename images for SEO.** We spot camera, phone and screenshot names, random characters and number-only names, and suggest a better name from the image title, ALT text or the post it belongs to. Rename one at a time, or many at once with a pattern like `{post_title}-{counter}` and a preview before anything changes.

**Nothing breaks.** Renaming changes every file of the image: the original, every size, the "-scaled" copy, edited versions and WebP/AVIF copies. Then every link is updated: posts and pages, page builders (Elementor, Divi, Beaver Builder, Bricks, WPBakery…), custom fields (ACF, Meta Box…), widgets, theme settings and comments. If any file can't be renamed, everything is put back.

**Old links keep working.** Someone with an old link, Google Images or an email you sent last year still gets the image: old file names redirect to the new ones automatically, for every size.

**Undo anything.** Every rename and replace is in the History, with one-click undo for the files, the data and the links.

**Replace a file, keep the URL.** Upload a new version of an image or PDF and keep its URL, ID and everywhere it's used. Or use the new file's name and update the links. The old file is kept aside so you can undo.

**Good names from the start.** New uploads get clean names automatically: lowercase, no accents, hyphens instead of spaces. Or name them after the post you upload them to.

= Everything is free =

* Find bad file names and get suggestions
* Rename one file, or many with patterns and a preview
* Updates links in posts, page builders, custom fields, options, widgets and comments
* 301 redirects from old file names, for every size
* History with undo
* Replace files: keep the URL, or use the new name
* Clean names on upload
* Lock files you never want renamed
* "Rename" and "Replace file" in the Media Library
* Simple and Advanced modes, plus a settings search that understands plain words
* WP-CLI: `wp rename-media find`, `rename`, `bulk`, `undo`

= Safe by design =

* Plans the whole rename first and never overwrites another file.
* All or nothing: if one file can't be renamed, the others are put back.
* Serialized and JSON data (used by page builders) is decoded, updated and saved correctly. Anything that can't be updated safely is left as is and reported.
* Replaced files are moved to a private folder, never deleted, so undo always works.

Tip: keep a recent backup, like with any tool that changes files.

== External services ==

Rename & Replace Media works on your server. Your files are never uploaded anywhere. The admin page connects to one service:

**Reinvent WP services** (`https://services.reinventwp.com`)

* Settings search: when you type in the settings search box, the text you type, the plugin name and version are sent to find matching settings. Nothing is sent until you search.
* Error reporting: only after you click "I Agree" on the privacy notice in the plugin's admin page. When that page hits an error, the error message, the page URL, your browser's user agent and the plugin version are sent so we can fix the problem. Before you agree, errors are only saved in the plugin's own log on your site.

[Terms of Service](https://reinventwp.com/terms-and-conditions) | [Privacy Policy](https://reinventwp.com/privacy)

== Source Code ==

The admin screen is built with React and TypeScript. The compiled files in `public/js` are generated with webpack from the human-readable source code included in the plugin at `source/admin`.

== Installation ==

1. Install the plugin from **Plugins → Add New**, or upload the zip.
2. Activate it. You land on **Media → Rename & Replace**.
3. Review the suggested names and rename.

== Frequently Asked Questions ==

= Will renaming break my pages? =

No. Every link to the file and all its sizes is updated, including inside page builders and custom fields. Old URLs also redirect to the new names, so links from other sites and search engines keep working.

= Can I undo a rename? =

Yes. Open History and click Undo. The files, the image data and the links go back to how they were. Undo the newest change of an image first.

= What's the difference between the two replace options? =

"Keep the file name and URL" puts the new file under the old name, so nothing else changes. Use it for an updated version of the same image or PDF. "Use the new file's name" gives the item the new file's name and updates the links, which is useful when the type changes (for example PNG to JPG).

= Why do I still see the old image after replacing it? =

Your browser or a CDN may have the old file cached under the same URL. Reload with Shift held down, or clear your CDN cache. We clear the caches of common caching plugins automatically.

= Does it change the attachment's URL in the database (GUID)? =

No. WordPress uses the GUID as a permanent ID, so it stays as it is.

== Screenshots ==

1. Camera and phone file names are found for you, each with a better name taken from its title, ALT text or post.
2. Rename many files at once with a pattern, and see every new name before anything changes.
3. Swap in a new version of a file and keep its URL, so every page shows the new image.
4. Undo a rename or replace from History; old URLs keep redirecting to the new names.

== Changelog ==

= 1.0.1 =
* The Reinvent WP Apps page loads its styles with wp_add_inline_style() instead of an inline style tag.
* A case-only rename (Beach.jpg to beach.jpg) never overwrites another file with that name on case-sensitive servers, and undoing a replace never overwrites a file that took the old name.

= 1.0.0 =
* First release.
