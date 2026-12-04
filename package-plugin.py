import argparse
import json
from pathlib import Path
from urllib.parse import urlsplit
from zipfile import ZIP_DEFLATED, ZipFile


parser = argparse.ArgumentParser(description='Package the Task Progress plugin.')
parser.add_argument('--mcp-url', help='HTTPS URL of an existing Task Progress /mcp endpoint')
args = parser.parse_args()
if args.mcp_url:
    try:
        url = urlsplit(args.mcp_url)
    except ValueError:
        parser.error('--mcp-url must be an absolute HTTPS URL')
    if url.scheme != 'https' or not url.hostname or url.username is not None or url.query or url.fragment:
        parser.error('--mcp-url must be an HTTPS URL without credentials, query, or fragment')

root = Path(__file__).resolve().parent
plugin = root / 'plugins' / 'task-progress'
# Reject a stale plugin manifest instead of packaging a mixed release.
version = json.loads((root / 'package.json').read_text(encoding='utf-8'))['version']
if json.loads((plugin / 'plugin.json').read_text(encoding='utf-8')).get('version') != version:
    parser.error('Task Progress plugin version does not match the product version')
output = root / 'dist' / ('task-progress-connected.zip' if args.mcp_url else 'task-progress.zip')
output.parent.mkdir(exist_ok=True)
with ZipFile(output, 'w', compression=ZIP_DEFLATED) as archive:
    for relative in ('plugin.json', 'skills/track-progress/SKILL.md'):
        archive.write(plugin / relative, f'task-progress/{relative}')
    if args.mcp_url:
        config = {
            '$schema': 'https://agent-plugins.org/schemas/1.0.0/mcp.schema.json',
            'mcpServers': {'task-progress-card': {'type': 'streamable-http', 'url': args.mcp_url}},
        }
        archive.writestr('task-progress/mcp.json', json.dumps(config, indent=2) + '\n')
print(output)
