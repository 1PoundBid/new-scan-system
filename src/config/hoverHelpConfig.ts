export interface HoverHelpExplanation {
  id: string;
  title: string;
  explanation: string;
  voiceText: string;
}

export const dashboardHelpConfig: Record<string, HoverHelpExplanation> = {
  'total-customers': {
    id: 'total-customers',
    title: 'Total Customers',
    explanation: 'Shows the total number of customer orders uploaded to the system',
    voiceText: 'This shows the total number of customers or orders that have been uploaded to your system. Each customer order may contain multiple items.'
  },
  'in-progress': {
    id: 'in-progress',
    title: 'In Progress',
    explanation: 'Orders currently being scanned to trays',
    voiceText: 'This shows orders that are currently in progress. These are orders where items are being scanned into tray locations but are not yet complete.'
  },
  'damaged-items': {
    id: 'damaged-items',
    title: 'Damaged Items',
    explanation: 'Items marked as damaged during scanning',
    voiceText: 'This shows the number of items that have been marked as damaged during the scanning process. These items may require special handling or replacement.'
  },
  'completed-orders': {
    id: 'completed-orders',
    title: 'Completed Orders',
    explanation: 'Customer orders that have been fully packed',
    voiceText: 'This shows customer orders that have been fully processed and packed into boxes, ready for shipment.'
  },
  'clear-data': {
    id: 'clear-data',
    title: 'Clear All Data',
    explanation: 'Removes all current orders and items for a fresh start',
    voiceText: 'This button clears all orders and items from your system. Use this when you want to start fresh with a new upload. Be careful, this action cannot be undone.'
  },
  'progress-bar': {
    id: 'progress-bar',
    title: 'Overall Progress',
    explanation: 'Visual representation of order completion percentage',
    voiceText: 'This progress bar shows the percentage of orders that have been completed. It helps you track how much work has been done and how much remains.'
  },
  'total-items': {
    id: 'total-items',
    title: 'Total Items',
    explanation: 'Total number of items across all orders',
    voiceText: 'This shows the total number of individual items across all customer orders in your system.'
  },
  'items-in-tray': {
    id: 'items-in-tray',
    title: 'Items in Tray',
    explanation: 'Items that have been scanned into tray locations',
    voiceText: 'This shows how many items have been successfully scanned into tray locations and are waiting to be packed into boxes.'
  },
  'items-packed': {
    id: 'items-packed',
    title: 'Items Packed',
    explanation: 'Items that have been packed into boxes',
    voiceText: 'This shows the number of items that have been scanned and packed into boxes, ready for shipment.'
  },
  'scan-to-tray-btn': {
    id: 'scan-to-tray-btn',
    title: 'Scan to Tray',
    explanation: 'Start scanning items into tray locations',
    voiceText: 'Click this button to start scanning items into tray locations. You will scan each item and assign it to a specific tray where it will wait until the customer order is ready to be packed.'
  },
  'scan-to-box-btn': {
    id: 'scan-to-box-btn',
    title: 'Scan to Box',
    explanation: 'Pack orders from trays into boxes',
    voiceText: 'Click this button to start packing orders. You will select a customer order, then scan all their items from the trays to pack them into a box for shipment.'
  },
  'upload-orders-btn': {
    id: 'upload-orders-btn',
    title: 'Upload Orders',
    explanation: 'Upload new customer orders from CSV or PDF',
    voiceText: 'Click this button to upload new customer orders. You can upload CSV files with order details or PDF postage documents from Whatnot.'
  },
  'warehouse-btn': {
    id: 'warehouse-btn',
    title: 'Warehouse Locations',
    explanation: 'Manage tray and storage locations',
    voiceText: 'Click this button to manage your warehouse locations. You can add, edit, or remove tray locations and configure your storage layout.'
  },
  'item-management-btn': {
    id: 'item-management-btn',
    title: 'Item Management',
    explanation: 'View and manage all items in the system',
    voiceText: 'Click this button to view and manage all items in your system. You can search for specific items, view their status, and make adjustments as needed.'
  },
  'box-management-btn': {
    id: 'box-management-btn',
    title: 'Box Management',
    explanation: 'Manage packed boxes and shipments',
    voiceText: 'Click this button to manage your packed boxes. You can view which boxes have been packed, their contents, and their shipment status.'
  },
  'reports-btn': {
    id: 'reports-btn',
    title: 'Reports and Analytics',
    explanation: 'View detailed reports and analytics',
    voiceText: 'Click this button to access reports and analytics. You can view detailed statistics, export data, and analyze your warehouse performance.'
  },
  'broadcast-btn': {
    id: 'broadcast-btn',
    title: 'Broadcast Manager',
    explanation: 'Send messages to team members',
    voiceText: 'Click this button to access the broadcast manager where you can send announcements and messages to your team members.'
  },
  'postage-btn': {
    id: 'postage-btn',
    title: 'Whatnot Postage',
    explanation: 'Upload and process Whatnot postage PDFs',
    voiceText: 'Click this button to upload Whatnot postage PDFs. The system will automatically extract order and tracking information from the PDF documents.'
  },
  'barcodes-btn': {
    id: 'barcodes-btn',
    title: 'Barcode Generator',
    explanation: 'Generate and print barcode labels',
    voiceText: 'Click this button to access the barcode generator. You can create and print barcode labels for your items and locations.'
  },
  'product-lister-btn': {
    id: 'product-lister-btn',
    title: 'Product Lister',
    explanation: 'List products on Whatnot marketplace',
    voiceText: 'Click this button to access the product listing tool. You can create product listings with photos and descriptions for the Whatnot marketplace.'
  },
  'recent-scans': {
    id: 'recent-scans',
    title: 'Recent Scans',
    explanation: 'Shows the most recent scanning activity',
    voiceText: 'This section shows your most recent scanning activity in real-time. Each scan is logged here with the item number, customer, and timestamp.'
  }
};

export const scanToTrayHelpConfig: Record<string, HoverHelpExplanation> = {
  'barcode-input': {
    id: 'barcode-input',
    title: 'Barcode Scanner Input',
    explanation: 'Scan or type item barcodes here',
    voiceText: 'This is where you scan or manually enter item barcodes. Use your USB barcode scanner, camera scanner, or type the barcode manually.'
  },
  'camera-scan-btn': {
    id: 'camera-scan-btn',
    title: 'Camera Scanner',
    explanation: 'Use device camera to scan barcodes',
    voiceText: 'Click this button to use your device camera to scan barcodes. This is useful when you do not have a USB barcode scanner available.'
  },
  'tray-assignment': {
    id: 'tray-assignment',
    title: 'Tray Assignment',
    explanation: 'The tray location where items will be stored',
    voiceText: 'This shows the tray location where the scanned items will be stored. The system automatically assigns the next available tray for each customer order.'
  },
  'floor-item-toggle': {
    id: 'floor-item-toggle',
    title: 'Floor Item Toggle',
    explanation: 'Mark large items that do not fit in trays',
    voiceText: 'Toggle this option for large items that cannot fit in standard trays. These items will be stored on the floor with a separate location code.'
  }
};

export const scanToBoxHelpConfig: Record<string, HoverHelpExplanation> = {
  'order-list': {
    id: 'order-list',
    title: 'Ready to Pack Orders',
    explanation: 'Orders where all items are scanned and ready for packing',
    voiceText: 'This list shows customer orders that are ready to be packed. All items for these orders have been scanned into trays and are waiting to be packed into boxes.'
  },
  'order-card': {
    id: 'order-card',
    title: 'Customer Order',
    explanation: 'Details about a customer order ready for packing',
    voiceText: 'This card shows details about a customer order including their username, the number of items, and the tray locations where their items are stored.'
  },
  'pack-button': {
    id: 'pack-button',
    title: 'Start Packing',
    explanation: 'Begin packing this customer order',
    voiceText: 'Click this button to start packing this customer order. You will then scan each item to verify and pack it into a box.'
  },
  'tracking-input': {
    id: 'tracking-input',
    title: 'Tracking Number',
    explanation: 'Enter the shipping tracking number for this order',
    voiceText: 'Enter the tracking number for this shipment. This helps track the package after it has been shipped to the customer.'
  }
};
