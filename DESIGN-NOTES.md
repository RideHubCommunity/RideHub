# From Figma to the finished website

We built the frontend from our Figma design, page by page. Most screens look and work the way we designed them: the dark theme with ivory text and red for important actions, the separate rider and shop areas, and the same pages and navigation. This note explains where the finished website differs from the design and why.

## Changes because of the backend

Some parts of the design need information our backend doesn't have. In those places we changed the design instead of showing fake data.

The design has a notifications bell, but the backend has no notifications. Instead, the Messages link shows how many messages are unread, the rider Overview has a "Needs attention" box for maintenance and appointments, and shops see new requests on the Booking Requests page.

The backend doesn't tell us whether a user has already appreciated a post or joined a group ride. The website shows this after the user clicks, but not when the page first loads.

The profile in the design has a cover photo and a @username. The backend has neither, so the cover shows the rider's first motorcycle and the profile uses the display name. Display names don't have to be unique, because the email address is what identifies an account.

The settings page in the design lets a user change their role. We decided early on that each account has one role, and the backend has no way to switch it, so this option isn't there. Appointments can't be rescheduled either, so a rider cancels and books a new time instead.

Posts and group rides don't have pages of their own. Clicking one in the community sidebar opens the right tab of the feed and scrolls to it.

## Smaller changes while building

We kept the text logo instead of designing an image logo. The example post on the landing page is labelled as an example, so nobody mistakes it for a real post. The posts, motorcycles, shops and listings you see come from the backend's demo data, and their photos come from placeholder image services.

A shop only shows as verified when the backend marks it as verified. Dates and times are shown in the visitor's own time zone.

The red bar on the rider Overview shows how far the motorcycle is from its next service. We calculate it from the last service record and the nearest mileage reminder.

On phones, the member sidebar opens as a drawer from the side, and the wide maintenance table scrolls sideways inside its box.

## Current status

Every page from the Figma design is built and connected to the backend. The other differences are small spacing and wording changes we made after testing the pages in the browser.