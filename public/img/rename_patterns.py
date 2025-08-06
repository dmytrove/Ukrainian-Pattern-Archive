import os
import json
import csv
import re
from pathlib import Path

# Parse TOC.txt
toc_data = []
with open('TOC.txt', 'r', encoding='utf-8') as f:
    for line in f:
        # Parse lines like "Bands - Height 1-4  - 1"
        parts = line.strip().split(' - ')
        if len(parts) >= 2:
            # Extract page number from the last part
            page_match = re.search(r'(\d+)\s*$', parts[-1])
            if page_match:
                page = int(page_match.group(1))
                
                # Determine type and class
                if len(parts) == 3:
                    # Format: Type - Class - Page
                    pattern_type = parts[0].strip()
                    class_info = parts[1].strip()
                elif len(parts) == 2:
                    # Format: Type - Page
                    pattern_type = parts[0].strip()
                    class_info = None
                else:
                    continue
                
                toc_data.append({
                    'type': pattern_type,
                    'class': class_info,
                    'page': page
                })

# Create mapping of pages to TOC entries
page_to_toc = {}
for entry in toc_data:
    page_to_toc[entry['page']] = entry

# Process all image files and fill gaps
image_files = sorted([f for f in os.listdir('.') if f.endswith('.jpg')])
pattern_data = []
rename_commands = []

# Initialize with first entry's type/class
current_type = toc_data[0]['type'] if toc_data else 'Unknown'
current_class = toc_data[0]['class'] if toc_data else None

for filename in image_files:
    # Extract page number from filename (subtract 14)
    parts = filename.split('_')
    file_page = int(parts[2])
    actual_page = file_page - 14
    
    # Check if this page is in TOC
    if actual_page in page_to_toc:
        # Update current type/class
        toc_info = page_to_toc[actual_page]
        if toc_info['type']:
            current_type = toc_info['type']
        if toc_info['class'] is not None:
            current_class = toc_info['class']
    else:
        # Use current type/class for pages not in TOC
        toc_info = {
            'type': current_type,
            'class': current_class,
            'page': actual_page
        }
    
    # Create new filename
    safe_type = toc_info['type'].replace(' ', '_').replace('/', '-') if toc_info['type'] else 'Unknown'
    safe_class = toc_info['class'].replace(' ', '_').replace('/', '-') if toc_info['class'] else ''
    
    if safe_class:
        new_filename = f"Page_{actual_page:03d}_{safe_type}_{safe_class}.jpg"
    else:
        new_filename = f"Page_{actual_page:03d}_{safe_type}.jpg"
    
    # Store pattern data
    pattern_data.append({
        'original_filename': filename,
        'new_filename': new_filename,
        'page': actual_page,
        'type': toc_info['type'],
        'class': toc_info['class'],
        'toc_entry': actual_page in page_to_toc
    })
    
    rename_commands.append(f'os.rename("{filename}", "{new_filename}")')

# Save to JSON
with open('pattern_catalog.json', 'w', encoding='utf-8') as f:
    json.dump(pattern_data, f, indent=2, ensure_ascii=False)

# Save to CSV
with open('pattern_catalog.csv', 'w', newline='', encoding='utf-8') as f:
    writer = csv.DictWriter(f, fieldnames=['page', 'type', 'class', 'original_filename', 'new_filename', 'toc_entry'])
    writer.writeheader()
    writer.writerows(pattern_data)

# Generate rename script
with open('execute_rename.py', 'w') as f:
    f.write('import os\n\n')
    f.write('# Execute all renames\n')
    for cmd in rename_commands:
        f.write(cmd + '\n')
    f.write('\nprint("Renamed {} files")'.format(len(rename_commands)))

print(f"Generated {len(pattern_data)} rename commands")
print("Files created:")
print("- pattern_catalog.json")
print("- pattern_catalog.csv") 
print("- execute_rename.py")
print("\nRun 'python execute_rename.py' to rename all files")