use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use base64::Engine;
use rand::rngs::OsRng;
use rand::RngCore;
use sha2::{Digest, Sha256};

/// Cryptographically secure PKCE S256 verifier/challenge pair and CSRF/OIDC nonces.
pub struct PkceBundle {
    pub code_verifier: String,
    pub code_challenge: String,
    pub state: String,
    pub nonce: String,
}

impl PkceBundle {
    pub fn generate() -> Self {
        let code_verifier = random_base64url(64);
        let code_challenge = compute_s256_challenge(&code_verifier);
        let state = random_base64url(32);
        let nonce = random_base64url(32);

        Self {
            code_verifier,
            code_challenge,
            state,
            nonce,
        }
    }
}

/// Computes `BASE64URL(SHA256(verifier))` without padding per RFC 7636.
pub fn compute_s256_challenge(verifier: &str) -> String {
    let mut hasher = Sha256::new();
    hasher.update(verifier.as_bytes());
    let digest = hasher.finalize();
    URL_SAFE_NO_PAD.encode(digest)
}

pub fn random_base64url(num_bytes: usize) -> String {
    let mut bytes = vec![0u8; num_bytes];
    OsRng.fill_bytes(&mut bytes);
    URL_SAFE_NO_PAD.encode(&bytes)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn generates_rfc7636_s256_challenge_without_padding() {
        // RFC 7636 Appendix B test vector.
        let verifier = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk";
        let expected = "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM";
        assert_eq!(compute_s256_challenge(verifier), expected);
    }

    #[test]
    fn generates_unique_random_bundles() {
        let a = PkceBundle::generate();
        let b = PkceBundle::generate();
        assert_ne!(a.code_verifier, b.code_verifier);
        assert_ne!(a.state, b.state);
        assert_ne!(a.nonce, b.nonce);
        assert!(!a.code_challenge.contains('='));
        assert!(a.code_verifier.len() >= 43);
    }
}
