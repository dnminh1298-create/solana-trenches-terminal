// Wallets followed by default: top 20 of the pump.fun trader leaderboard, plus a few added by hand ("$1M Christmas Comp" standings).
// Snapshot taken 2026-12-12 from https://pump.fun/leaderboard. Public on-chain addresses; the live standings change.
export type TopWallet = { rank: number; name: string; address: string };

export const TOP_WALLETS: TopWallet[] = [
  { rank: 1, name: "_logjam", address: "AH39BneW9UeWxQysUcwogQrYFdPvJuRVZ5w4ccq9SKfL" },
  { rank: 2, name: "nima", address: "8ZMLeKMVAY5qyKW4tCCpDiD8D2GsYcEkXV497zLWDN5s" },
  { rank: 3, name: "ily", address: "AcoNeFQsTPYs7ZrH8RMWaxxGJTTQJJ4H5aTXmptaz5UK" },
  { rank: 4, name: "cefuli", address: "EFmDSnRbFCHkUz3z9vVMahma725xe8zXoT1ru7ymwAgz" },
  { rank: 5, name: "2kprio", address: "2p8oSST3XGoAs7YCgn3LkRPenVcq3vZNkepcLiTEK1D5" },
  { rank: 6, name: "damianprosa", address: "AEeJUPCiGR3yCoukTh1G58o4LYsUEyzrXtfmfMc2kJMX" },
  { rank: 7, name: "PortaP", address: "4hSXPtxZgXFpo6Vxq9yqxNjcBoqWN3VoaPJWonUtupzD" },
  { rank: 8, name: "crypticd22", address: "4NbdPJQHpD7bQrvuJ8wPuVtaWJeU41JzDyjWwGr9UAVF" },
  { rank: 9, name: "ic1cle", address: "6RrPRane81JMD8gn7VHyNwMaoDbq51HNxNVaS9XeNgCS" },
  { rank: 10, name: "schoen", address: "5hAgYC8TJCcEZV7LTXAzkTrm7YL29YXyQQJPCNrG84zM" },
  { rank: 11, name: "DustCalls", address: "FzVQSzj8JJr6WMGqbUHzx2XH1KkrfxRrRPv6WcbbZmND" },
  { rank: 12, name: "eth", address: "9CQKjrYoMht2b19dm7gXpLAt1EuE8izqGbSCFDXxCAwc" },
  { rank: 13, name: "ziliivanili", address: "7cmjac2qNRQDjursDgkNbpsNAmW13warVghYpp2CCGk7" },
  { rank: 14, name: "nothingandwin", address: "pwZpq97vcUqG5r79PMYJ2rPdJeVfuqdTaxmNvj5KYMR" },
  { rank: 15, name: "moneyman1104", address: "9mNdTGr1mw5KkFBwdBXXdYDWsHDsG6pruQFNqwuPBRxj" },
  { rank: 16, name: "goodnarwhal6106", address: "8MPy8CXZZutrVkKUHoz6GuzqsuxHsZZ5vJqnVhprtT9b" },
  { rank: 17, name: "collectible", address: "EnPjBjzy6zaufzpZ2m3Q8nPS3KpyiRxNLKtcSiMYwWCa" },
  { rank: 18, name: "KayThedoc", address: "DYAn4XpAkN5mhiXkRB7dGq4Jadnx6XYgu8L5b3WGhbrt" },
  { rank: 19, name: "Mudo9453", address: "ESzv76MdjyiaNikq9trqoP2VxyDSxJKxuhL21vKuUWs5" },
  { rank: 20, name: "DaDefiDon", address: "45gXWi4NRKC6D3c161wZMAY6U1JaiGd6axTWCNxe87xk" },
];

// Extra wallets added by hand (no leaderboard handle).
export const EXTRA_WALLETS: string[] = [
  "5iMEhVPLgojwjUHWWhgCPWkz3rRoYQkP95CC7xDsJpAV",
  "DHBBCrZZau2ijCiHvNrrufbg1R7N9M91n3W9wWSYFQDs",
  "2oMqsiXy3e1CSb8ay5hvrqvKhXPpEgUWwfBhZ97zX5uE",
  "D76wPPvRy8exabgFPivkV4JVcHDNVzTKC2YxxwbMTyGb",
  "BAgSNMLmsboDxbZmUhPg7Sady4gVifKQx4ztz4Mh6N4Z",
  "31xn6jPHHyiGjPuDwDnZNEkt1qris4opqjNFwEP1UpSm",
  "7rtp6u7wqdoYHTwosPTtdtNuosmfR36DX7xdvirnG5RX",
  "qMbWXjt12FyqBkoMRDKDGb19B9MGKCmiRd3dHEBmdqN",
  "H1LMsJZQrQ93EE1yDws3EEoQatj66gdnTPYdqb4ojPeV",
  "86VoVyQ2jTbvFZPHEfknkKeaHvDMwGDowUx8uGTgSCVn",
];

/** Everyone followed on a first visit. */
export const DEFAULT_FOLLOW: string[] = [...TOP_WALLETS.map((w) => w.address), ...EXTRA_WALLETS];

