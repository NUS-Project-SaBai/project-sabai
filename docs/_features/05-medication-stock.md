---
title: Medication Stock
excerpt: This page handles the viewing, editing, and splitting of medication stock.
permalink: /features/medication-stock/
---

## Introduction

The Medication Stock page handles the medication stock. The page contains two buttons to configure the medication brands and medication active ingredients, both whose product documentation lies in a different page.

## Viewing Medication Stock

Stock is listed by status: active first, then reserved, then discarded and donated, then dispensed. Active stock is sorted by soonest expiry, then oldest batch first, so expired stock appears at the top of the list. This is the same order orders take stock in, except that orders skip expired stock: the first unexpired active row of an ingredient is the next one to be used. Other statuses show the most recently added stock first. Stock that has been fully split (quantity 0) is hidden.

The list shows 25 rows per page. Use the 'Previous' and 'Next' buttons below the table to move between pages. Rows are highlighted red when their active ingredient is low on stock, counting active stock on every page, not just the one shown.

## Adding Medication Stock

To add a stock, an 'Add Stock' button is on the top right of the screen. Upon clicking the button, a modal will display on the screen. The fields are:
- Location*: Free-text
- Quantity*: Positive integer only
- Expiry date*: Date picker
- Brand + Active Ingredient*: Dropdown, containing the medication brands previously configured in the medication-brands page.
- Status*: Dropdown (active, discarded, donated, dispensed, reserved)
- Remarks: Free-text

Where "*" denotes required fields. Clicking the 'Save' button while any of the required fields are missing will result in error messages being displayed.

## Editing Medication Stock

Upcoming feature

## Splitting Medication Stock

Upcoming feature

## Upcoming Features

- Restrict 'dispensed' and 'reserved' status dropdown option - they are meant for internal use only.
- Make page more mobile friendly
- Add editing stock feature
- Add splitting stock feature
- Move 'Manage Brands' and 'Manage Active Ingredients' button elsewhere and style it properly
