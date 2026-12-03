=== Reinvent Rename & Replace Media ===
Contributors: reinventwp
Tags: rename images, replace image, rename media, image seo, media library
Requires at least: 6.2
Tested up to: 7.1
Requires PHP: 7.4
Stable tag: 1.1.0
Version: 1.1.0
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

Rename & Replace Media works on your server. Your files are never uploaded anywhere. The plugin connects to one external service, operated by us:

**Reinvent WP Services** (services.reinventwp.com), used for five things:

1. Settings search. When you type in the settings search box on the plugin's admin page, it sends the text you typed, the plugin name and the plugin version to find matching settings. Nothing is sent until you type a search.
2. Error reports. They are sent only after you click "I Agree" on the privacy notice in the plugin's admin page. When the admin page hits an error, it sends the error message, the admin page URL (which includes your site address), your browser's user agent and the plugin version, so we can fix the problem. Before you agree, errors are only saved in the plugin's own error log on your site.
3. The list of Reinvent WP apps on the **Reinvent WP → Dashboard** page. The plugin shows a built-in list there and contacts no one to show it. Only when an administrator clicks **Refresh** on that page does your site download the current list from Reinvent WP Services (services.reinventwp.com) and keep a copy for 30 days. That request carries your server's IP address, as every web request does, and nothing else about your site or you.
4. The assistant (the **Describe a problem with your site** field) on the **Reinvent WP → Dashboard** page and on this plugin's page. Nothing is sent until you open it. Once it's open (it stays open on later admin pages until you close it), your browser asks Reinvent WP Services whether the assistant is available, which shares your IP address. When you send a question, it is sent with any screenshots or text files you attach to it (of a file, only its newest part, with emails, IP addresses, passwords and keys hidden by your browser first), the last few messages of the conversation and the list of Reinvent WP plugins on your site (whether each is active, inactive or not installed, and its version), so the answer can point to the right plugin and setting. Nothing is stored; the conversation stays in your browser tab. If you send feedback from the assistant's form, your email, site address and message go to the Reinvent WP team, like the feedback form.
5. Site report. To improve the plugin and help us debug when you report an error, the plugin's admin page sends your site address, the admin email, the plugin version and the plugin's settings (no passwords or keys) when the page loads and when you save the settings.

Reinvent WP Services: [Terms of use](https://reinventwp.com/terms-and-conditions), [Privacy policy](https://reinventwp.com/privacy).

== Source Code ==

The admin screen is built with React and TypeScript. The compiled files in `public/js` are generated with webpack from the human-readable source code included in the plugin at `source/admin`. The Reinvent WP → Dashboard page and the assistant (`public/hub`) are built from https://github.com/reinventwp/reinventwp-apps.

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

= 1.1.0 =
* The Reinvent WP Dashboard has a new look: a short intro, a summary of your apps, and the assistant on the page, which waits until you press Start chatting.

= 1.0.9 =
* Updated the Reinvent WP Apps page and the assistant.

= 1.0.8 =
* With AI Agent, the Reinvent WP Assistant can rename and replace files for you, and undo.
* Improved the Reinvent WP Apps page and assistant.

= 1.0.7 =
* The Reinvent WP Assistant can now read and change Rename & Replace Media settings for you (you approve every change) and explain problems from the error log: on the plugin's page, and on every admin page when AI Agent is active.

= 1.0.6 =
* The Reinvent WP → Dashboard page is new: the plugins every site needs first, the rest of our plugins by category, and your installed apps.

= 1.0.5 =
* Fixed: the message after replacing a file no longer splits ordinary words across lines; only long file names wrap.

= 1.0.4 =
* Fixed: the "Rename" and "Replace file" links in the Media Library (and in the attachment details) opened the Home tab instead of that file's Rename or Replace screen.

= 1.0.3 =
* The admin page now sends a short site report (site address, admin email, plugin version and settings) to help us improve the plugin and debug reported errors. See External services in the readme.

= 1.0.2 =
* New: describe a problem with your site on the Reinvent WP → Dashboard page or on this plugin's page, and the assistant suggests the Reinvent WP app that fixes it.
* New: the Reinvent WP → Dashboard page shows your Reinvent WP apps first, then the others you can install, from an up-to-date list (read once a day, with a built-in list as fallback).

= 1.0.1 =
* The Reinvent WP Apps page loads its styles with wp_add_inline_style() instead of an inline style tag.
* A case-only rename (Beach.jpg to beach.jpg) never overwrites another file with that name on case-sensitive servers, and undoing a replace never overwrites a file that took the old name.

= 1.0.0 =
* First release.
