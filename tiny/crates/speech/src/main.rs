#![cfg_attr(windows, windows_subsystem = "windows")]
fn main() { swoopdive_speech::worker::main(std::env::args_os().skip(1)) }
