import hashlib
import hmac
import secrets
from django.contrib.auth.hashers import BasePasswordHasher, mask_hash

class NodeScryptPasswordHasher(BasePasswordHasher):
    """
    Password hasher compatible with the existing WardSignal/Fix9ja Node.js crypto.scryptSync implementation:
    Format: node_scrypt$<salt_hex>$<derived_key_hex> (or legacy <salt_hex>:<derived_key_hex>)
    Parameters: N=16384, r=8, p=1, dklen=64
    """
    algorithm = "node_scrypt"

    def salt(self):
        return secrets.token_hex(16)

    def encode(self, password, salt):
        assert password is not None
        assert salt and "$" not in salt
        derived = hashlib.scrypt(
            password.encode("utf-8"),
            salt=salt.encode("utf-8"),
            n=16384,
            r=8,
            p=1,
            dklen=64
        ).hex()
        return f"{self.algorithm}${salt}${derived}"

    def verify(self, password, encoded):
        try:
            if encoded.startswith(f"{self.algorithm}$"):
                _, salt, key = encoded.split("$", 2)
            elif ":" in encoded and "$" not in encoded:
                # Legacy Node format: <salt_hex>:<hash_hex>
                salt, key = encoded.split(":", 1)
            else:
                return False

            derived = hashlib.scrypt(
                password.encode("utf-8"),
                salt=salt.encode("utf-8"),
                n=16384,
                r=8,
                p=1,
                dklen=64
            ).hex()
            return hmac.compare_digest(derived, key)
        except Exception:
            return False

    def safe_summary(self, encoded):
        if "$" in encoded:
            algorithm, salt, key = encoded.split("$", 2)
        else:
            algorithm = "node_scrypt (legacy)"
            salt, key = encoded.split(":", 1)
        return {
            "algorithm": algorithm,
            "salt": mask_hash(salt, show=4),
            "hash": mask_hash(key, show=6),
        }
