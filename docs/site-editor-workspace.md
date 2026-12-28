# Editing a large site (#49)

[UX1](#ux1) · [UX2](#ux2) · [UX3](#ux3)

A portfolio owner returning to a 91-page site needs to locate a page, edit its content immediately and review exactly what publication will replace. Keep #48 translations and the existing document and service contracts.

## UX1

Use the supplied narrow and wide screenshots to reorganize SiteEditor navigation and layout. Verify that search, current row and return work even on the last page, with the text and save action in reach on entry.

## UX2

After UX1, update the same component and English labels. Separate technical options, preserve unsaved edits, make section changes and image placement clear and keep publication review bounded. Exercise invalid input, cancellation and retry.

## UX3

Prepare an independent 91-page fixture in parallel with UX1. Integrate both flows in the editor Playwright suite after UX2, inspect screenshot sidecars and pixels at 375×667 and 1280×800. The integration owner checks the publisher and live shell separately.

## Implementation notes

The original light canvas and blue controls overrode GeeSome’s dark theme. Use Vue Material theme variables with the application’s purple background, dark cards and amber primary action. Keep Edit pages as the main entry. On phones the Pages button switches between the editor and a retained list. On desktop keep the list beside the form. Filter by title, slug or section, and reveal the current row on return. Rename beside the list heading.

Suggest a unique slug for new pages with ASCII letters or numbers until manually edited. Keep inclusion and section visible. Group URL and order separately, move cover and article options below the text and nest template identifiers. Keep the existing revision, upload and publication APIs. Only a successful queue result indicates publication.

## Review and recovery

The first browser pass exposed lost focus during validation. Validate before disabling the editor for the save request. Keep the section form visible across the mobile breakpoint, clear a filter that hides the next page after deletion, and reset confirmation when leaving for My sites so that reload errors stay actionable. The active mobile drawer now stacks above the overlay even when it uses the full variant.

Run `npm run test:e2e:screens -- --site-editor` with Node 18. Check the paired sites, workspace, navigation, editor, preview, article, gallery, theme and publication captures under `.agent/tasks/site-editor/screenshots`. The 390×844 drawer test simulates the shell classes. It does not exercise authentication or live routing.

## Search indexing at publication

The review shows a checkbox only when editor load supplies a boolean
`allowSearchIndexing`. It belongs to the site, outside the draft. Cancel or
leave the review to discard the choice. Confirm sends a changed value with
the saved revision. A successful queue result establishes the next default.
Disabling indexing leaves the site public to anyone with its link.

Compare the publication and indexing screenshot pairs for the expanded page
list and the checked state. The browser fixture also covers keyboard control,
failed publication, retry, opt-out and an older server without the field.
