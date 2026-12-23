#!/bin/bash

incPluginVersion() {
	CUR_VERS=$(cat pom.xml | awk '/<version>([0-9]+\.).*/ {print $0; exit;}' | grep -P '[0-9\.]+' -o);
	BUILD_NUM=$(echo $CUR_VERS | grep -P '[0-9]+$' -o)
	FIRST_PART_OF_VERS=$(echo $CUR_VERS | grep -P '^[0-9]+\.[0-9]+\.' -o)
	NEW_BUILD_NUM=$(($BUILD_NUM+1))

	echo "$CUR_VERS -> $FIRST_PART_OF_VERS$NEW_BUILD_NUM"


	sed -i "s:<version>$CUR_VERS</version>:<version>$FIRST_PART_OF_VERS$NEW_BUILD_NUM</version>:" pom.xml
	# Удаляем старые чанки Nuxt из target/classes перед копированием нового dist.
	rm -rf -- target/classes/dist || return 1
	atlas-mvn package -o
}

incPluginVersion
