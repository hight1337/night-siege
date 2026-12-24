#!/usr/bin/env bash
# Rebuild art. Usage: art/build.sh <name ...>   or   art/build.sh all
cd "$(dirname "$0")/.."; mkdir -p art/out public/{models,textures,icons,ui}
export B="${BLENDER:-/c/Program Files/Blender Foundation/Blender 5.3/blender.exe}"
CHARS="bones hound knight ghost brute necro king archer drowned warden diver singer golem morena"
TOWERS="spot tier2 tier3 t_arrow t_fire t_ice t_bolt m_ballista m_dragon m_winter m_thunder m_pitch m_shard m_spark m_steam m_comet m_aurora h_ballista h_dragon f_ice f_bolt f_winter f_thunder f_comet f_aurora"
PROPS="fort bell crypt gate tree_a tree_b grave_a grave_b grave_c rock_a rock_b fence lamp ruin bush tuft skulls arrow pot dart meteor brand bulwark spruce_a spruce_b hut boat floe reed hole rack shell"
one() { case " $CHARS " in *" $1 "*) f=chars;; *) case " $TOWERS " in *" $1 "*) f=towers;; *) case " $PROPS " in *" $1 "*) f=props;; *) case $1 in ground_*) f=ground;; *) f=$1;; esac;; esac;; esac;; esac
  t=$SECONDS; "$B" -b --factory-startup -P art/$f.py -- "$1" > "art/out/$1.log" 2>&1
  grep -E "^ASSET|^[A-Za-z]*Error|line [0-9]+, in" "art/out/$1.log" || tail -3 "art/out/$1.log"; echo "  $1 $((SECONDS-t))s"; }
export -f one; export CHARS TOWERS PROPS
[ "$1" = all ] && set -- $CHARS $TOWERS $PROPS ground_{1..7} ground_{9..15}
printf '%s\n' "$@" | xargs -P "${JOBS:-6}" -I{} bash -c 'one {}'
