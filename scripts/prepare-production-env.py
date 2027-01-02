from pathlib import Path
import base64, gzip, hashlib, json, os, re, sqlite3, subprocess, sys, tempfile

path = Path(sys.argv[1])
private_model = os.environ.get("ROOM_DESIGN_MEASURE_AI_MODEL", "").strip()
private_tier = os.environ.get("ROOM_DESIGN_MEASURE_AI_SERVICE_TIER", "").strip()
if not private_model or not private_tier or any(c in private_model + private_tier for c in "\r\n"):
    raise SystemExit("Missing private measured-plan analysis settings")
lines = path.read_text(encoding="utf-8").splitlines()
fuga_price_data = os.environ.get("ROOM_DESIGN_FUGA_PRICE_DATA", "").strip() or next(
    (line.partition("=")[2].strip() for line in lines if line.startswith("ROOM_DESIGN_FUGA_PRICE_DATA=")), ""
)
try:
    fuga_prices = json.loads(base64.b64decode(fuga_price_data, validate=True))
    if not isinstance(fuga_prices, dict) or not fuga_prices or any(
        not re.fullmatch(r"[A-Z0-9]+-[a-z0-9-]+", selection) or type(price) is not int or price <= 0
        for selection, price in fuga_prices.items()
    ):
        raise ValueError
except ValueError:
    raise SystemExit("Missing or invalid private FUGA price data") from None
lumen_price_data = os.environ.get("ROOM_DESIGN_LUMEN_CENTER_PRICES", "").strip()
try:
    lumen_prices = json.loads(base64.b64decode(lumen_price_data, validate=True))
    if not isinstance(lumen_prices, dict) or not lumen_prices or any(
        not re.fullmatch(r"[A-Za-z0-9._/+ -]{1,96}", sku) or type(price) is not int or price <= 0
        for sku, price in lumen_prices.items()
    ):
        raise ValueError
except ValueError:
    raise SystemExit("Missing or invalid private Lumen Center price data") from None
laudarte_price_data = os.environ.get("ROOM_DESIGN_LAUDARTE_PRICES", "").strip()
try:
    laudarte_prices = json.loads(base64.b64decode(laudarte_price_data, validate=True))
    if not isinstance(laudarte_prices, dict) or not laudarte_prices or any(
        not re.fullmatch(r"[a-z0-9-]{1,96}", sku) or type(price) is not int or price <= 0
        for sku, price in laudarte_prices.items()
    ):
        raise ValueError
except ValueError:
    raise SystemExit("Missing or invalid private Laudarte price data") from None
united_alabaster_price_data = os.environ.get("ROOM_DESIGN_UNITED_ALABASTER_PRICES", "").strip()
try:
    united_alabaster_prices = json.loads(base64.b64decode(united_alabaster_price_data, validate=True))
    if not isinstance(united_alabaster_prices, dict) or not united_alabaster_prices or any(
        not re.fullmatch(r"[A-Za-z0-9/.-]{1,96}", sku) or type(price) is not int or price <= 0
        for sku, price in united_alabaster_prices.items()
    ):
        raise ValueError
except ValueError:
    raise SystemExit("Missing or invalid private United Alabaster price data") from None
united_alabaster_catalog = json.loads(subprocess.check_output([
    "git", "show", f"{sys.argv[4]}:lib/united-alabaster-products.json"
]))
united_alabaster_skus = {variant["sku"] for item in united_alabaster_catalog for variant in item["variants"]}
if set(united_alabaster_prices) != united_alabaster_skus:
    raise SystemExit("United Alabaster private prices do not match catalog SKUs")
print("UNITED_ALABASTER_PRIVATE_PRICES=verified")
naturedesign_price_data = os.environ.get("ROOM_DESIGN_NATUREDESIGN_PRICES", "").strip()
try:
    naturedesign_prices = json.loads(base64.b64decode(naturedesign_price_data, validate=True))
    if not isinstance(naturedesign_prices, dict) or not naturedesign_prices or any(
        not re.fullmatch(r"[a-z0-9-]{1,128}/[a-z0-9-]{1,96}", key) or type(price) is not int or price <= 0
        for key, price in naturedesign_prices.items()
    ):
        raise ValueError
except ValueError:
    raise SystemExit("Missing or invalid private Naturedesign price data") from None
naturedesign_catalog = json.loads(subprocess.check_output([
    "git", "show", f"{sys.argv[4]}:lib/naturedesign-products.json"
]))
naturedesign_configurations = {
    f'{item["id"]}/{variant["id"]}' for item in naturedesign_catalog for variant in item["variants"]
}
if not set(naturedesign_prices) <= naturedesign_configurations:
    raise SystemExit("Naturedesign private prices refer to unknown configurations")
print("NATUREDESIGN_PRIVATE_PRICES=verified")
giovannetti_price_data = os.environ.get("ROOM_DESIGN_GIOVANNETTI_PRICES", "").strip()
try:
    giovannetti_prices = json.loads(base64.b64decode(giovannetti_price_data, validate=True))
    if not isinstance(giovannetti_prices, dict) or not giovannetti_prices or any(
        type(price) is not int or price <= 0 for price in giovannetti_prices.values()
    ):
        raise ValueError
except ValueError:
    raise SystemExit("Missing or invalid private Giovannetti price data") from None
giovannetti_catalog = json.loads(subprocess.check_output([
    "git", "show", f"{sys.argv[4]}:lib/giovannetti-products.json"
]))
giovannetti_configurations = {
    f'{item["id"]}/{variant["id"]}' for item in giovannetti_catalog for variant in item["variants"]
}
if set(giovannetti_prices) != giovannetti_configurations:
    raise SystemExit("Giovannetti private prices do not match the catalog configurations")
print("GIOVANNETTI_PRIVATE_PRICES=verified")
wendelbo_price_data = os.environ.get("ROOM_DESIGN_WENDELBO_PRICES", "").strip()
wendelbo_catalog = json.loads(subprocess.check_output([
    "git", "show", f"{sys.argv[4]}:lib/wendelbo-products.json"
]))
wendelbo_groups = {
    option["id"]: set(option["groups"]) for item in wendelbo_catalog["products"] for option in item["options"]
}
try:
    wendelbo_prices = json.loads(gzip.decompress(base64.b64decode(wendelbo_price_data, validate=True)))
    if not isinstance(wendelbo_prices, dict) or set(wendelbo_prices) != set(wendelbo_groups):
        raise ValueError
    for option, groups in wendelbo_prices.items():
        if not isinstance(groups, dict) or set(groups) != wendelbo_groups[option] or any(
            type(cents) is not int or cents <= 0 or cents > 2**53 - 1 for cents in groups.values()
        ):
            raise ValueError
except (OSError, EOFError, ValueError):
    raise SystemExit("Missing or invalid private Wendelbo price data") from None
print("WENDELBO_PRIVATE_PRICES=verified")
cattelan_bundle = Path.home() / f".room-design-cattelan-prices-{sys.argv[4]}"
cattelan_catalog = json.loads(subprocess.check_output([
    "git", "show", f"{sys.argv[4]}:lib/cattelan-italia-products.json"
]))
cattelan_options = {
    item["id"]: {option["id"] for option in item["options"]} for item in cattelan_catalog["products"]
}
try:
    cattelan_prices = json.loads(gzip.decompress(base64.b64decode(cattelan_bundle.read_bytes(), validate=True)))
    if not isinstance(cattelan_prices, dict) or set(cattelan_prices) != set(cattelan_options):
        raise ValueError
    for model, options in cattelan_prices.items():
        if not isinstance(options, dict) or not options or set(options) != cattelan_options[model] or any(
            type(cents) is not int or cents <= 0 or cents > 2**53 - 1 for cents in options.values()
        ):
            raise ValueError
except (OSError, EOFError, ValueError):
    raise SystemExit("Missing or invalid private Cattelan Italia price data") from None
print("CATTELAN_PRIVATE_PRICES=verified")
copenhagen_data = os.environ.get("ROOM_DESIGN_101_COPENHAGEN_PRICES", "").strip()
try:
    copenhagen_prices = json.loads(gzip.decompress(base64.b64decode(copenhagen_data, validate=True)))
    if not isinstance(copenhagen_prices, dict) or any(
        not key.isdigit() or type(price) is not int or price <= 0
        for key, price in copenhagen_prices.items()
    ):
        raise ValueError
except (OSError, EOFError, ValueError):
    raise SystemExit("Missing or invalid private 101 Copenhagen price data") from None
copenhagen_catalog = json.loads(subprocess.check_output([
    "git", "show", f"{sys.argv[4]}:lib/lighting-block-models.json"
]))["101-copenhagen"]
if sum(v["sku"] in copenhagen_prices for model in copenhagen_catalog for v in model["variants"]) < 726:
    raise SystemExit("Insufficient 101 Copenhagen price coverage")
print("COPENHAGEN_PRIVATE_PRICES=verified")
calia_italia_price_data = os.environ.get("ROOM_DESIGN_CALIA_ITALIA_PRICES", "").strip()
try:
    calia_italia_prices = json.loads(gzip.decompress(base64.b64decode(calia_italia_price_data, validate=True)))
    if not isinstance(calia_italia_prices, dict) or not calia_italia_prices or any(
        not re.fullmatch(r"[a-z0-9-]{1,128}/[a-z0-9-]{1,96}", key) or type(price) is not int or price <= 0
        for key, price in calia_italia_prices.items()
    ):
        raise ValueError
except (OSError, EOFError, ValueError):
    raise SystemExit("Missing or invalid private Calia Italia price data") from None
calia_italia_catalog = json.loads(subprocess.check_output([
    "git", "show", f"{sys.argv[4]}:lib/calia-italia-products.json"
]))
calia_italia_priced_configurations = {
    f'{item["id"]}/{variant["id"]}' for item in calia_italia_catalog for variant in item["variants"] if variant["finish"]
}
if set(calia_italia_prices) != calia_italia_priced_configurations:
    raise SystemExit("Calia Italia private prices do not match the priced catalog configurations")
print("CALIA_ITALIA_PRIVATE_PRICES=verified")
calia_configurator_price_data = os.environ.get("ROOM_DESIGN_CALIA_CONFIGURATOR_PRICES", "").strip()
try:
    price_tables = json.loads(gzip.decompress(base64.b64decode(calia_configurator_price_data, validate=True)))
    if not isinstance(price_tables, dict) or set(price_tables) != {"armchairs", "sofas", "factorySofas"}:
        raise ValueError
    for table in price_tables.values():
        if not isinstance(table, dict) or not table:
            raise ValueError
        for article, prices in table.items():
            if not re.fullmatch(r"[A-Z0-9+ -]{1,100}", article, re.IGNORECASE) or not isinstance(prices, dict) or not prices:
                raise ValueError
            if any(not re.fullmatch(r"[A-Z0-9]{2}", code) or type(price) is not int or price <= 0 for code, price in prices.items()):
                raise ValueError
except (OSError, EOFError, ValueError):
    raise SystemExit("Missing or invalid private Calia Italia configurator prices") from None
print("CALIA_CONFIGURATOR_PRIVATE_PRICES=verified")
current_saloni_data = next(
    (line.partition("=")[2].strip() for line in lines if line.startswith("ROOM_DESIGN_SALONI_PRICES=")), ""
)
saloni_price_data = os.environ.get("ROOM_DESIGN_SALONI_PRICES", "").strip() or current_saloni_data
try:
    def unpack_saloni(value):
        return json.loads(gzip.decompress(base64.b64decode(value, validate=True)))

    saloni_prices = unpack_saloni(saloni_price_data) if saloni_price_data else None
    # An additive release must retain the server's module, bed and nightstand prices.
    if isinstance(saloni_prices, dict) and set(saloni_prices) == {"factory_additions"}:
        additions = saloni_prices["factory_additions"]
        if not current_saloni_data or not isinstance(additions, dict) or not additions:
            raise ValueError
        saloni_prices = unpack_saloni(current_saloni_data)
        for model, rows in additions.items():
            existing = saloni_prices["factory"].setdefault(model, [])
            articles = {row.get("article") for row in existing}
            for row in rows:
                article = row["article"]
                if not re.fullmatch(r"[0-9]{12}", article):
                    raise ValueError
                if article not in articles:
                    existing.append(row)
                    articles.add(article)
    elif not saloni_price_data:
        storage = Path(sys.argv[2]) / "storage"
        saloni_prices = {
            group: json.loads((storage / f"saloni-{group}-prices.json").read_text(encoding="utf-8"))
            for group in ("factory", "module")
        }
    saloni_price_data = base64.b64encode(gzip.compress(
        json.dumps(saloni_prices, ensure_ascii=False, separators=(",", ":")).encode("utf-8"), mtime=0
    )).decode("ascii")
    if not isinstance(saloni_prices, dict) or set(saloni_prices) != {"factory", "module"}:
        raise ValueError
    factory_prices, module_prices = saloni_prices["factory"], saloni_prices["module"]
    if not isinstance(factory_prices, dict) or not factory_prices or not isinstance(module_prices, dict) or not module_prices:
        raise ValueError
    for entries in factory_prices.values():
        if not isinstance(entries, list) or not entries or any(
            not isinstance(entry, dict) or not isinstance(entry.get("id"), str)
            or not isinstance(entry.get("label"), str) or type(entry.get("cents")) is not int or entry["cents"] <= 0
            for entry in entries
        ):
            raise ValueError
    for entries in module_prices.values():
        if not isinstance(entries, dict) or not entries or any(
            not re.fullmatch(r"[0-9]{12}", article) or type(cents) is not int or cents <= 0
            for article, cents in entries.items()
        ):
            raise ValueError
except (OSError, EOFError, ValueError, KeyError, TypeError, AttributeError):
    raise SystemExit("Missing or invalid private Saloni prices") from None
print("SALONI_PRIVATE_PRICES=verified")
gio_dir = Path.home() / "roomdesign-assets" / "giovannetti-e1d10432d77c"
for filename in ("catalog.json", "rates.json"):
    if not json.loads((gio_dir / filename).read_text(encoding="utf-8")):
        raise SystemExit("Missing Giovannetti configurator data")
vankov_dir = Path.home() / "roomdesign-assets" / "vankov-6355a6b80622"
for filename in ("catalog.json", "prices.json"):
    if not json.loads((vankov_dir / filename).read_text(encoding="utf-8")):
        raise SystemExit("Missing VANKOV server data")
print("VANKOV_ASSET_PATH=verified")

cattelan_price_dir = Path(sys.argv[2]) / "cattelan-italia"
cattelan_price_dir.mkdir(mode=0o700, exist_ok=True)
cattelan_price_bytes = json.dumps(cattelan_prices, separators=(",", ":"), sort_keys=True).encode()
cattelan_price_version = hashlib.sha256(cattelan_price_bytes).hexdigest()
cattelan_price_file = cattelan_price_dir / f"{cattelan_price_version}.json"
with tempfile.NamedTemporaryFile(dir=cattelan_price_dir, delete=False) as temporary:
    temporary_path = Path(temporary.name)
    try:
        temporary.write(cattelan_price_bytes)
        temporary.close()
        os.replace(temporary_path, cattelan_price_file)
    finally:
        temporary_path.unlink(missing_ok=True)
updates = {
    "ROOM_DESIGN_MEASURE_AI_MODEL": private_model,
    "ROOM_DESIGN_MEASURE_AI_SERVICE_TIER": private_tier,
    "ROOM_DESIGN_DATA_DIR": sys.argv[2],
    "ROOM_DESIGN_FUGA_PRICE_DATA": fuga_price_data,
    "ROOM_DESIGN_LUMEN_CENTER_ENABLED": "1",
    "ROOM_DESIGN_LUMEN_CENTER_PRICES": lumen_price_data,
    "ROOM_DESIGN_LAUDARTE_ENABLED": "1",
    "ROOM_DESIGN_LAUDARTE_PRICES": laudarte_price_data,
    "ROOM_DESIGN_NATUREDESIGN_ENABLED": "1",
    "ROOM_DESIGN_NATUREDESIGN_CATALOG_ENABLED": "1",
    "ROOM_DESIGN_NATUREDESIGN_PRICES": naturedesign_price_data,
    "ROOM_DESIGN_GIOVANNETTI_CATALOG_ENABLED": "1",
    "ROOM_DESIGN_GIOVANNETTI_PRICES": giovannetti_price_data,
    "ROOM_DESIGN_WENDELBO_CATALOG_ENABLED": "1",
    "ROOM_DESIGN_WENDELBO_PRICES": wendelbo_price_data,
    "ROOM_DESIGN_CATTELAN_ENABLED": "1",
    "ROOM_DESIGN_CATTELAN_PRICE_FILE": str(cattelan_price_file),
    "ROOM_DESIGN_101_COPENHAGEN_PRICES": copenhagen_data,
    "ROOM_DESIGN_CALIA_ITALIA_ENABLED": "1",
    "ROOM_DESIGN_CALIA_ITALIA_PRICES": calia_italia_price_data,
    "ROOM_DESIGN_CALIA_CONFIGURATOR_ENABLED": "1",
    "ROOM_DESIGN_CALIA_PROGRESSIVE_3D": "1",
    "ROOM_DESIGN_CALIA_CONFIGURATOR_PRICES": calia_configurator_price_data,
    "ROOM_DESIGN_SALONI_ENABLED": "1",
    "ROOM_DESIGN_SALONI_PRICES": saloni_price_data,
    "ROOM_DESIGN_UNITED_ALABASTER_ENABLED": "1",
    "ROOM_DESIGN_UNITED_ALABASTER_PRICES": united_alabaster_price_data,
    "ROOM_DESIGN_VANKOV_CONFIGURATOR_ENABLED": "1",
    "ROOM_DESIGN_VANKOV_DATA_DIR": str(vankov_dir),
    "ROOM_DESIGN_GIOVANNETTI_DATA_DIR": str(gio_dir),
    "ROOM_DESIGN_PARQUET_DIR": "/home/codex/roomdesign-assets/floor-coverings-20261120",
    "OPENAI_TEXT_MODEL": "gpt-6.1-sol",
    "ROOM_DESIGN_MEASURE_AI_ENABLED": "1",
    "NEXT_PUBLIC_ONO_V2_ENABLED": "true",
    "ONO_V2_ENABLED": "true",
    "ROOM_DWG_CONVERTER": sys.argv[3],
}
for s3_setting, pattern in {
    "ROOM_DESIGN_GIOVANNETTI_S3_BUCKET": r"[a-z0-9-]{3,63}",
    "ROOM_DESIGN_GIOVANNETTI_S3_ACCESS_KEY_ID": r"[A-Za-z0-9_-]{16,128}",
    "ROOM_DESIGN_GIOVANNETTI_S3_SECRET_ACCESS_KEY": r"[A-Za-z0-9+/=_-]{32,160}",
}.items():
    value = os.environ.get(s3_setting, "").strip()
    if not re.fullmatch(pattern, value):
        raise SystemExit("Missing or invalid Giovannetti production S3 configuration")
    updates[s3_setting] = value

regional_secret = os.environ.get("ROOM_DESIGN_REGIONAL_ACCOUNT_SECRET", "").strip()
if not re.fullmatch(r"[0-9a-f]{64}", regional_secret):
    raise SystemExit("Missing regional account service configuration")
data_root = Path(sys.argv[2])
database_uri = (data_root / "room-design.sqlite").as_uri() + "?mode=ro"
with sqlite3.connect(database_uri, uri=True) as connection:
    protected_admins = connection.execute(
        "SELECT email FROM users WHERE global_role = 'admin' AND lower(email) LIKE ?",
        ("testaimoblernorr@%",),
    ).fetchall()
if len(protected_admins) != 1 or not re.fullmatch(r"[^\s@=]+@[^\s@=]+", protected_admins[0][0]):
    raise SystemExit("Could not identify the protected Room Design administrator")
updates.update({
    "ROOM_DESIGN_REGIONAL_ACCOUNT_SITE": "https://roomdesign.com.ru",
    "ROOM_DESIGN_REGIONAL_ACCOUNT_ORIGIN": "https://accounts.roomdesign.com.ru",
    "ROOM_DESIGN_REGIONAL_ACCOUNT_SECRET": regional_secret,
    "ROOM_DESIGN_REGIONAL_LEGACY_ADMIN": protected_admins[0][0],
    "ROOM_DESIGN_REGIONAL_ENFORCE_FILE": str(data_root / ".regional-legacy-disabled"),
    "NEXT_PUBLIC_ROOM_DESIGN_REGIONAL_ACCOUNT_SITE": "https://roomdesign.com.ru",
    "NEXT_PUBLIC_ROOM_DESIGN_REGIONAL_ACCOUNT_ORIGIN": "https://accounts.roomdesign.com.ru",
})
print("REGIONAL_ADMIN_GUARD=verified")

output = []
seen = set()
for line in lines:
    key = line.split("=", 1)[0].strip() if "=" in line else ""
    if key in updates:
        if key not in seen:
            output.append(f"{key}={updates[key]}")
            seen.add(key)
    else:
        output.append(line)
for key, value in updates.items():
    if key not in seen:
        output.append(f"{key}={value}")
path.write_text("\n".join(output) + "\n", encoding="utf-8")
